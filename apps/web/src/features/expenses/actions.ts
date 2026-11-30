'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import * as z from 'zod'
import { createClient } from '@/lib/supabase/server'
import { DOCUMENTS_BUCKET } from '@/features/documents/pdf/image-loader'
import { getActiveTenant } from '@/lib/tenant'
import { todayInMadrid } from '@/lib/dates'
import { normalizeFiscalId } from '@/lib/validators/nif'
import { isAcceptableSupplierNif } from '../suppliers/schema'
import { attachmentPath, belongsToTenant } from './attachment'
import { expenseSchema, confirmProblems, rawExpenseFromValues, type ExpenseInput } from './schema'
import { validateExpenseUpload } from './file-validation'
import { fromCents, sumLines } from './totals'
import { replaceTaxLines } from './tax-lines'

export type ExpenseFormState = { error?: string; fieldErrors?: Record<string, string[]>; success?: string } | null
export type UploadStart = { ok: true; id: string } | { ok: false; error: string }
type SimpleOutcome = { ok: true } | { ok: false; error: string }

const GENERIC_SAVE_ERROR = 'No se pudo guardar el gasto. Inténtalo de nuevo.'
const idSchema = z.uuid({ error: 'Gasto no válido.' })

// tenant_id y usuario salen siempre de la sesión del servidor, nunca del formulario.
async function requireActor(): Promise<{ tenantId: string; userId: string | null }> {
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  return { tenantId: active.tenant.id, userId: data.user?.id ?? null }
}

function revalidateExpenses(id?: string) {
  revalidatePath('/gastos')
  if (id) revalidatePath(`/gastos/${id}`)
  revalidatePath('/dashboard')
}

// Mensaje de error de Postgres/RPC: los mensajes de la base de datos ya están en español.
function dbMessage(error: { message: string } | null, fallback: string): string {
  return error?.message?.trim() ? error.message : fallback
}

// Guarda la cabecera y las líneas. Solo para gastos pendientes de revisar.
async function persistExpense(tenantId: string, id: string, input: ExpenseInput): Promise<SimpleOutcome> {
  const supabase = await createClient()
  const sums = sumLines(input.lines)

  // Con proveedor de la lista, el nombre y el NIF salen de su ficha (fuente de verdad).
  let supplierName = input.supplierName
  let supplierNif = input.supplierNif
  if (input.supplierId) {
    const { data: supplier } = await supabase
      .from('suppliers')
      .select('legal_name, nif')
      .eq('id', input.supplierId)
      .eq('tenant_id', tenantId)
      .maybeSingle()
    if (!supplier) return { ok: false, error: 'El proveedor seleccionado no existe o no tienes acceso.' }
    supplierName = supplier.legal_name
    supplierNif = supplier.nif
  }

  const { data, error } = await supabase
    .from('expenses')
    .update({
      supplier_id: input.supplierId,
      supplier_name: supplierName,
      supplier_nif: supplierNif,
      invoice_number: input.invoiceNumber,
      issue_date: input.issueDate,
      operation_date: input.operationDate,
      due_date: input.dueDate,
      description: input.description,
      category_id: input.categoryId,
      irpf_rate: input.irpfRate,
      irpf_amount: input.irpfAmount,
      total: input.total ?? 0,
      tax_base: fromCents(sums.base),
      vat_total: fromCents(sums.vat),
      surcharge_total: fromCents(sums.surcharge),
      vat_deductible: input.vatDeductible,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .eq('status', 'pending_review')
    .select('id')
    .maybeSingle()

  if (error) return { ok: false, error: dbMessage(error, GENERIC_SAVE_ERROR) }
  if (!data) return { ok: false, error: 'El gasto no existe, ya está confirmado o no tienes acceso.' }

  return replaceTaxLines(supabase, tenantId, id, input.lines)
}

async function confirmInDatabase(id: string): Promise<SimpleOutcome> {
  const supabase = await createClient()
  const { error } = await supabase.rpc('confirm_expense', { p_expense_id: id })
  if (error) return { ok: false, error: dbMessage(error, 'No se pudo confirmar el gasto.') }
  return { ok: true }
}

// Lee un formulario de gasto (o devuelve los errores de campo).
function parseExpenseForm(formData: FormData) {
  return expenseSchema.safeParse(rawExpenseFromValues((name) => String(formData.get(name) ?? '')))
}

function fieldErrorsOf(error: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'general')
    out[key] = [...(out[key] ?? []), issue.message]
  }
  return out
}

// Guardado desde la ficha (y creación manual). Con intent=confirm, además confirma si no hay problemas.
async function saveFromForm(tenantId: string, id: string, formData: FormData): Promise<ExpenseFormState> {
  const parsed = parseExpenseForm(formData)
  if (!parsed.success) return { error: 'Revisa los campos marcados.', fieldErrors: fieldErrorsOf(parsed.error) }

  const saved = await persistExpense(tenantId, id, parsed.data)
  if (!saved.ok) return { error: saved.error }

  if (formData.get('intent') !== 'confirm') return { success: 'Borrador guardado.' }

  const problems = confirmProblems(parsed.data)
  if (problems.length > 0) {
    return { error: `Guardado como borrador, pero no se puede confirmar: ${problems.join(' ')}` }
  }
  const confirmed = await confirmInDatabase(id)
  if (!confirmed.ok) return { error: `Guardado como borrador, pero no se pudo confirmar: ${confirmed.error}` }
  revalidateExpenses(id)
  redirect(`/gastos/${id}?flash=gasto-confirmado`)
}

// 1) Crea el borrador y sube el original. Devuelve el id para la lectura IA.
export async function startExpenseUpload(formData: FormData): Promise<UploadStart> {
  const file = formData.get('file')
  if (!(file instanceof File)) return { ok: false, error: 'No se ha recibido ningún fichero.' }
  const check = validateExpenseUpload({ name: file.name, type: file.type, size: file.size })
  if (!check.ok) return { ok: false, error: check.error }

  const { tenantId, userId } = await requireActor()
  const supabase = await createClient()
  const { data: row, error: insertError } = await supabase
    .from('expenses')
    .insert({ tenant_id: tenantId, source: 'ai', status: 'pending_review', created_by: userId, total: 0 })
    .select('id')
    .single()
  if (insertError || !row) return { ok: false, error: 'No se pudo crear el gasto. Inténtalo de nuevo.' }

  const year = Number(todayInMadrid().slice(0, 4))
  const path = attachmentPath(tenantId, year, row.id, check.extension)
  const bytes = new Uint8Array(await file.arrayBuffer())
  const { error: uploadError } = await supabase.storage.from(DOCUMENTS_BUCKET).upload(path, bytes, { contentType: check.mime, upsert: false })
  if (uploadError) {
    await supabase.from('expenses').delete().eq('id', row.id).eq('tenant_id', tenantId)
    return { ok: false, error: 'No se pudo subir el fichero. Inténtalo de nuevo.' }
  }

  const { error: pathError } = await supabase.from('expenses').update({ attachment_path: path }).eq('id', row.id).eq('tenant_id', tenantId)
  if (pathError) return { ok: false, error: 'El fichero se subió, pero no se pudo asociar al gasto. Inténtalo de nuevo.' }

  revalidateExpenses()
  return { ok: true, id: row.id }
}

// Guardar la ficha de un gasto pendiente (intent=save) o guardar y confirmar (intent=confirm).
export async function saveExpense(_prev: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
  const parsedId = idSchema.safeParse(formData.get('id'))
  if (!parsedId.success) return { error: 'Gasto no válido.' }
  const { tenantId } = await requireActor()
  const state = await saveFromForm(tenantId, parsedId.data, formData)
  if (state?.success) revalidateExpenses(parsedId.data)
  return state
}

// Alta manual: crea el gasto (origen manual) y, si procede, lo confirma.
export async function createExpense(_prev: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
  // Se valida antes de crear nada: un formulario con errores no deja borradores huérfanos.
  const parsed = parseExpenseForm(formData)
  if (!parsed.success) return { error: 'Revisa los campos marcados.', fieldErrors: fieldErrorsOf(parsed.error) }

  const { tenantId, userId } = await requireActor()
  const supabase = await createClient()
  const { data: row, error } = await supabase
    .from('expenses')
    .insert({ tenant_id: tenantId, source: 'manual', status: 'pending_review', created_by: userId, total: 0 })
    .select('id')
    .single()
  if (error || !row) return { error: GENERIC_SAVE_ERROR }

  const saved = await persistExpense(tenantId, row.id, parsed.data)
  if (!saved.ok) {
    await supabase.from('expenses').delete().eq('id', row.id).eq('tenant_id', tenantId)
    return { error: saved.error }
  }

  // Si no se puede confirmar, queda como borrador y la ficha muestra qué falta.
  let confirmed = false
  if (formData.get('intent') === 'confirm' && confirmProblems(parsed.data).length === 0) {
    confirmed = (await confirmInDatabase(row.id)).ok
  }
  revalidateExpenses(row.id)
  redirect(`/gastos/${row.id}?flash=${confirmed ? 'gasto-confirmado' : 'gasto-creado'}`)
}

export async function reopenExpense(_prev: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
  const parsedId = idSchema.safeParse(formData.get('id'))
  if (!parsedId.success) return { error: 'Gasto no válido.' }
  await requireActor()
  const supabase = await createClient()
  const { error } = await supabase.rpc('reopen_expense', { p_expense_id: parsedId.data })
  if (error) return { error: dbMessage(error, 'No se pudo reabrir el gasto.') }
  revalidateExpenses(parsedId.data)
  redirect(`/gastos/${parsedId.data}?flash=gasto-reabierto`)
}

// Solo borradores. Borra las líneas, el gasto y, si existe, el original en Storage.
export async function deleteExpenseDraft(_prev: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
  const parsedId = idSchema.safeParse(formData.get('id'))
  if (!parsedId.success) return { error: 'Gasto no válido.' }
  const { tenantId } = await requireActor()
  const supabase = await createClient()

  const { data: row } = await supabase
    .from('expenses')
    .select('id, status, attachment_path')
    .eq('id', parsedId.data)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!row) redirect('/gastos')
  if (row.status !== 'pending_review') return { error: 'Solo se pueden eliminar borradores. Reábrelo antes de eliminarlo.' }

  await supabase.from('expense_tax_lines').delete().eq('expense_id', row.id).eq('tenant_id', tenantId)
  const { error } = await supabase.from('expenses').delete().eq('id', row.id).eq('tenant_id', tenantId).eq('status', 'pending_review')
  if (error) return { error: dbMessage(error, 'No se pudo eliminar el gasto.') }

  if (row.attachment_path && belongsToTenant(row.attachment_path, tenantId)) {
    await supabase.storage.from(DOCUMENTS_BUCKET).remove([row.attachment_path])
  }
  revalidateExpenses()
  redirect('/gastos?flash=gasto-eliminado')
}

// Crea un proveedor español con los datos del gasto y lo vincula. Si el NIF ya existe, enlaza ese proveedor.
export async function createSupplierFromExpense(_prev: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
  const parsedId = idSchema.safeParse(formData.get('id'))
  if (!parsedId.success) return { error: 'Gasto no válido.' }
  const legalName = String(formData.get('legal_name') ?? '').trim()
  const nif = String(formData.get('nif') ?? '').trim()
  if (legalName.length < 2) return { error: 'Indica la razón social.', fieldErrors: { legal_name: ['Indica la razón social.'] } }
  if (!nif || !isAcceptableSupplierNif(nif, 'ES')) {
    return { error: 'Indica un NIF/CIF español válido.', fieldErrors: { nif: ['Indica un NIF/CIF español válido.'] } }
  }

  const { tenantId } = await requireActor()
  const supabase = await createClient()
  const normalized = normalizeFiscalId(nif)

  const { data: existing } = await supabase.from('suppliers').select('id').eq('tenant_id', tenantId).eq('nif', normalized).maybeSingle()
  let supplierId = existing?.id ?? null
  if (!supplierId) {
    const { data: created, error } = await supabase
      .from('suppliers')
      .insert({ tenant_id: tenantId, legal_name: legalName.slice(0, 200), nif: normalized, country_code: 'ES', country: 'España' })
      .select('id')
      .single()
    if (error || !created) return { error: dbMessage(error, 'No se pudo crear el proveedor.') }
    supplierId = created.id
  }

  const { data: supplier } = await supabase.from('suppliers').select('legal_name, nif').eq('id', supplierId).eq('tenant_id', tenantId).single()
  const { error: linkError } = await supabase
    .from('expenses')
    .update({
      supplier_id: supplierId,
      supplier_name: supplier?.legal_name ?? legalName,
      supplier_nif: supplier?.nif ?? normalized,
      updated_at: new Date().toISOString(),
    })
    .eq('id', parsedId.data)
    .eq('tenant_id', tenantId)
    .eq('status', 'pending_review')
  if (linkError) return { error: 'No se pudo vincular el proveedor al gasto.' }

  revalidateExpenses(parsedId.data)
  revalidatePath('/proveedores')
  return { success: existing ? 'Ese NIF ya existía: el gasto se ha vinculado a ese proveedor.' : 'Proveedor creado y vinculado al gasto.' }
}
