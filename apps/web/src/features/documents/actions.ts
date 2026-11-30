'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveTenant } from '@/lib/tenant'
import { diffLines, finalPosition, tempPosition } from './line-diff'
import { issueSchema, parseDraft, type IssuePathErrors, type ParsedDraft } from './schema'
import { getInvoiceBreakdown } from './queries'
import { matchKnownDbMessage } from './db-messages'
import { ensureStoredInvoicePdf } from './pdf/service'
import { issueBlockers, ivaIncluidoOf } from './simplified'

export type DbTotals = {
  taxBase: number
  vatTotal: number
  surchargeTotal: number
  irpfAmount: number
  total: number
}

export type SaveResult =
  | {
      ok: true
      id: string
      isNew: boolean
      totals: DbTotals
      breakdown: { vat_rate: number; surcharge_rate: number; base: number; vat_amount: number; surcharge_amount: number }[]
    }
  | { ok: false; error: string; fieldErrors?: IssuePathErrors }

export type ActionResult = { ok: true } | { ok: false; error: string }

export type CustomerHit = { id: string; legal_name: string; nif: string | null; country_code: string }
export type ProductHit = {
  id: string
  name: string
  unit: string | null
  unit_price: number
  vat_rate: number
  discount_pct: number
  description: string | null
}

const GENERIC_SAVE_ERROR = 'No se pudo guardar el borrador. Inténtalo de nuevo.'

// Traduce errores de los triggers de la BD (y de PostgREST) a mensajes en español.
// 1. Si el mensaje ya es un texto conocido de la BD, se muestra tal cual.
// 2. Si no, se usa la traducción por palabras clave (respaldo para errores desconocidos).
function friendlyDbError(message: string | undefined, fallback: string): string {
  const known = matchKnownDbMessage(message)
  if (known) return known
  // Mensaje de límite de factura simplificada: texto de la BD (importe variable), se muestra tal cual.
  if (message?.includes('La factura simplificada no puede superar')) return message.trim()

  const text = (message ?? '').toLowerCase()
  if (text.includes('only draft') || text.includes('draft') || text.includes('issued')) {
    return 'Esta factura ya está emitida y no se puede modificar.'
  }
  if (text.includes('line')) return 'La factura no tiene líneas válidas.'
  if (text.includes('nif')) {
    return 'El cliente no tiene NIF. Para una factura completa (F1) añade su NIF o usa factura simplificada (F2).'
  }
  if (text.includes('customer')) return 'Selecciona un cliente.'
  if (text.includes('series') || text.includes('later') || text.includes('posterior')) {
    return 'Ya existe una factura posterior en la serie. Revisa la fecha de emisión.'
  }
  return fallback
}

async function requireTenantId(): Promise<string | null> {
  const active = await getActiveTenant()
  return active ? active.tenant.id : null
}

async function readBackTotals(documentId: string): Promise<DbTotals | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('documents')
    .select('tax_base, vat_total, surcharge_total, irpf_amount, total')
    .eq('id', documentId)
    .single()
  if (error || !data) return null
  return {
    taxBase: Number(data.tax_base),
    vatTotal: Number(data.vat_total),
    surchargeTotal: Number(data.surcharge_total),
    irpfAmount: Number(data.irpf_amount),
    total: Number(data.total),
  }
}

// Escribe la cabecera y reemplaza las líneas. Sólo para borradores.
async function writeDraft(tenantId: string, draft: ParsedDraft): Promise<SaveResult> {
  const supabase = await createClient()
  const header = {
    customer_id: draft.customer_id,
    invoice_type: draft.invoice_type,
    operation_date: draft.operation_date,
    due_date: draft.due_date,
    discount_pct: draft.discount_pct,
    irpf_rate: draft.irpf_rate,
    notes: draft.notes,
  }

  let documentId: string
  let isNew = false

  if (draft.id === null) {
    const { data, error } = await supabase
      .from('documents')
      .insert({ ...header, tenant_id: tenantId, doc_type: 'invoice', status: 'draft' })
      .select('id')
      .single()
    if (error || !data) {
      console.error('saveDraft insert', error)
      return { ok: false, error: friendlyDbError(error?.message, GENERIC_SAVE_ERROR) }
    }
    documentId = data.id
    isNew = true
  } else {
    const { data: current, error: readError } = await supabase
      .from('documents')
      .select('id, status, legacy_table')
      .eq('id', draft.id)
      .eq('tenant_id', tenantId)
      .eq('doc_type', 'invoice')
      .maybeSingle()
    if (readError) return { ok: false, error: GENERIC_SAVE_ERROR }
    if (!current) return { ok: false, error: 'La factura no existe o no tienes acceso.' }
    if (current.status !== 'draft' || current.legacy_table) {
      return { ok: false, error: 'Esta factura ya está emitida y no se puede modificar.' }
    }

    const { error } = await supabase.from('documents').update(header).eq('id', current.id).eq('tenant_id', tenantId)
    if (error) {
      console.error('saveDraft update', error)
      return { ok: false, error: friendlyDbError(error.message, GENERIC_SAVE_ERROR) }
    }
    documentId = current.id
  }

  // Reemplazo de líneas: borrar, mover temporales, fijar, insertar.
  const { data: existing, error: linesError } = await supabase
    .from('document_lines')
    .select('id')
    .eq('document_id', documentId)
  if (linesError) return { ok: false, error: GENERIC_SAVE_ERROR }

  const plan = diffLines(
    (existing ?? []).map((row) => row.id),
    draft.lines.map((line) => ({ id: line.id }))
  )

  if (plan.remove.length > 0) {
    const { error } = await supabase.from('document_lines').delete().in('id', plan.remove).eq('document_id', documentId)
    if (error) return { ok: false, error: friendlyDbError(error.message, GENERIC_SAVE_ERROR) }
  }

  for (const { id, index } of plan.update) {
    const { error } = await supabase
      .from('document_lines')
      .update({ position: tempPosition(index) })
      .eq('id', id)
      .eq('document_id', documentId)
    if (error) return { ok: false, error: friendlyDbError(error.message, GENERIC_SAVE_ERROR) }
  }

  for (const { id, index } of plan.update) {
    const line = draft.lines[index]
    if (!line || line.id !== id) continue
    const { error } = await supabase
      .from('document_lines')
      .update({
        position: finalPosition(index),
        product_id: line.product_id,
        description: line.description,
        quantity: line.quantity,
        unit_price: line.unit_price,
        discount_pct: line.discount_pct,
        vat_rate: line.vat_rate,
        surcharge_rate: line.surcharge_rate,
      })
      .eq('id', id)
      .eq('document_id', documentId)
    if (error) return { ok: false, error: friendlyDbError(error.message, GENERIC_SAVE_ERROR) }
  }

  for (const { index } of plan.insert) {
    const line = draft.lines[index]
    if (!line) continue
    const { error } = await supabase.from('document_lines').insert({
      document_id: documentId,
      tenant_id: tenantId,
      position: finalPosition(index),
      product_id: line.product_id,
      description: line.description,
      quantity: line.quantity,
      unit_price: line.unit_price,
      discount_pct: line.discount_pct,
      vat_rate: line.vat_rate,
      surcharge_rate: line.surcharge_rate,
    })
    if (error) return { ok: false, error: friendlyDbError(error.message, GENERIC_SAVE_ERROR) }
  }

  // Totales siempre desde la BD: el trigger los recalcula.
  const totals = await readBackTotals(documentId)
  if (!totals) return { ok: false, error: GENERIC_SAVE_ERROR }
  const breakdown = (await getInvoiceBreakdown(documentId)).map((row) => ({
    vat_rate: Number(row.vat_rate),
    surcharge_rate: Number(row.surcharge_rate),
    base: Number(row.base),
    vat_amount: Number(row.vat_amount),
    surcharge_amount: Number(row.surcharge_amount),
  }))

  revalidatePath('/facturas')
  revalidatePath(`/facturas/${documentId}`)
  revalidatePath('/dashboard')
  return { ok: true, id: documentId, isNew, totals, breakdown }
}

export async function saveDraft(input: unknown): Promise<SaveResult> {
  const tenantId = await requireTenantId()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }

  const parsed = parseDraft(input)
  if (!parsed.ok) return { ok: false, error: 'Revisa los campos marcados.', fieldErrors: parsed.errors }

  // El cliente debe pertenecer al tenant (RLS también lo impone).
  if (parsed.data.customer_id) {
    const supabase = await createClient()
    const { data } = await supabase
      .from('customers')
      .select('id')
      .eq('id', parsed.data.customer_id)
      .eq('tenant_id', tenantId)
      .maybeSingle()
    if (!data) return { ok: false, error: 'Cliente no válido.' }
  }

  return writeDraft(tenantId, parsed.data)
}

export async function issueInvoice(input: unknown): Promise<ActionResult> {
  const tenantId = await requireTenantId()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }

  const parsed = issueSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos no válidos.' }

  const supabase = await createClient()
  const { data: current } = await supabase
    .from('documents')
    .select('id, status, legacy_table, invoice_type, customer_id')
    .eq('id', parsed.data.id)
    .eq('tenant_id', tenantId)
    .eq('doc_type', 'invoice')
    .maybeSingle()
  if (!current) return { ok: false, error: 'La factura no existe o no tienes acceso.' }
  if (current.status !== 'draft' || current.legacy_table) {
    return { ok: false, error: 'Esta factura ya está emitida.' }
  }

  // Comprobaciones previas (la BD vuelve a validar): cliente en F1 y límite de F2 con IVA incluido.
  const [totals, tenant] = await Promise.all([
    readBackTotals(parsed.data.id),
    supabase.from('tenants').select('simplified_invoice_limit').eq('id', tenantId).single(),
  ])
  const blocks = issueBlockers({
    invoiceType: current.invoice_type === 'F2' ? 'F2' : 'F1',
    customerId: current.customer_id,
    ivaIncluido: totals ? ivaIncluidoOf(totals) : null,
    limit: Number(tenant.data?.simplified_invoice_limit ?? 400),
  })
  const [firstBlock] = blocks
  if (firstBlock) return { ok: false, error: firstBlock.message }

  const { error } = await supabase.rpc('issue_document', {
    p_document_id: parsed.data.id,
    p_issue_date: parsed.data.issue_date,
    p_series_code: undefined,
  })
  if (error) {
    console.error('issue_document', error)
    return { ok: false, error: friendlyDbError(error.message, 'No se pudo emitir la factura. Revisa los datos e inténtalo de nuevo.') }
  }

  // Generar el PDF no bloquea la emisión: si falla, la ruta /pdf lo generará después.
  let pdfFailed = false
  try {
    await ensureStoredInvoicePdf(tenantId, parsed.data.id)
  } catch (pdfError) {
    console.error('issue: pdf generation failed', parsed.data.id, pdfError)
    pdfFailed = true
  }

  revalidatePath('/facturas')
  revalidatePath(`/facturas/${parsed.data.id}`)
  revalidatePath('/dashboard')
  redirect(`/facturas/${parsed.data.id}?flash=${pdfFailed ? 'factura-emitida-pdf' : 'factura-emitida'}`)
}

export async function deleteDraft(id: string): Promise<ActionResult> {
  const tenantId = await requireTenantId()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }

  const supabase = await createClient()
  const { data: current } = await supabase
    .from('documents')
    .select('id, status, legacy_table')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .eq('doc_type', 'invoice')
    .maybeSingle()
  if (!current) return { ok: false, error: 'La factura no existe o no tienes acceso.' }
  if (current.status !== 'draft' || current.legacy_table) {
    return { ok: false, error: 'Sólo se pueden eliminar borradores.' }
  }

  const { error: linesError } = await supabase.from('document_lines').delete().eq('document_id', id)
  if (linesError) return { ok: false, error: friendlyDbError(linesError.message, 'No se pudo eliminar el borrador.') }

  const { error } = await supabase.from('documents').delete().eq('id', id).eq('tenant_id', tenantId)
  if (error) return { ok: false, error: friendlyDbError(error.message, 'No se pudo eliminar el borrador.') }

  revalidatePath('/facturas')
  revalidatePath('/dashboard')
  redirect('/facturas?flash=factura-eliminada')
}

// Crea un borrador copiando cliente, cabecera y líneas (sin fechas ni número).
export async function duplicateInvoice(id: string): Promise<ActionResult> {
  const tenantId = await requireTenantId()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }

  const supabase = await createClient()
  const { data: source } = await supabase
    .from('documents')
    .select('customer_id, invoice_type, discount_pct, irpf_rate, notes')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .eq('doc_type', 'invoice')
    .maybeSingle()
  if (!source) return { ok: false, error: 'La factura no existe o no tienes acceso.' }

  const { data: lines, error: linesError } = await supabase
    .from('document_lines')
    .select('product_id, description, quantity, unit_price, discount_pct, vat_rate, surcharge_rate, position')
    .eq('document_id', id)
    .order('position', { ascending: true })
  if (linesError) return { ok: false, error: 'No se pudieron leer las líneas.' }

  const { data: created, error } = await supabase
    .from('documents')
    .insert({
      tenant_id: tenantId,
      doc_type: 'invoice',
      status: 'draft',
      customer_id: source.customer_id,
      invoice_type: source.invoice_type,
      discount_pct: source.discount_pct,
      irpf_rate: source.irpf_rate,
      notes: source.notes,
    })
    .select('id')
    .single()
  if (error || !created) return { ok: false, error: 'No se pudo crear el borrador.' }

  if (lines && lines.length > 0) {
    const { error: insertError } = await supabase.from('document_lines').insert(
      lines.map((line) => ({
        tenant_id: tenantId,
        document_id: created.id,
        product_id: line.product_id,
        description: line.description,
        quantity: line.quantity,
        unit_price: line.unit_price,
        discount_pct: line.discount_pct,
        vat_rate: line.vat_rate,
        surcharge_rate: line.surcharge_rate,
        position: line.position,
      }))
    )
    if (insertError) {
      // Sin líneas no hay borrador útil: deshacemos la cabecera.
      await supabase.from('documents').delete().eq('id', created.id)
      return { ok: false, error: 'No se pudieron copiar las líneas.' }
    }
  }

  revalidatePath('/facturas')
  redirect(`/facturas/${created.id}?flash=factura-duplicada`)
}

// ---------- Búsquedas para los pickers ----------

export async function searchCustomers(query: string): Promise<CustomerHit[]> {
  const tenantId = await requireTenantId()
  if (!tenantId) return []
  const term = query.replace(/[,()"\\%_*]/g, '').trim().slice(0, 80)
  const supabase = await createClient()
  let request = supabase
    .from('customers')
    .select('id, legal_name, nif, country_code')
    .eq('tenant_id', tenantId)
    .eq('active', true)
    .order('legal_name', { ascending: true })
    .limit(10)
  if (term) request = request.or(`legal_name.ilike.%${term}%,nif.ilike.%${term}%`)
  const { data } = await request
  return data ?? []
}

export async function searchProducts(query: string): Promise<ProductHit[]> {
  const tenantId = await requireTenantId()
  if (!tenantId) return []
  const term = query.replace(/[,()"\\%_*]/g, '').trim().slice(0, 80)
  const supabase = await createClient()
  let request = supabase
    .from('products')
    .select('id, name, unit, unit_price, vat_rate, discount_pct, description')
    .eq('tenant_id', tenantId)
    .eq('active', true)
    .order('name', { ascending: true })
    .limit(10)
  if (term) request = request.or(`name.ilike.%${term}%,sku.ilike.%${term}%`)
  const { data } = await request
  return (data ?? []).map((row) => ({
    ...row,
    unit_price: Number(row.unit_price),
    vat_rate: Number(row.vat_rate),
    discount_pct: Number(row.discount_pct),
  }))
}
