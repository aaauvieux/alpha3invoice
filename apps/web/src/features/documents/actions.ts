'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveTenant } from '@/lib/tenant'
import { diffLines, finalPosition, tempPosition } from './line-diff'
import { issueSchema, parseDraft, type IssuePathErrors, type ParsedDraft } from './schema'
import { getInvoiceBreakdown } from './queries'
import { matchKnownDbMessage } from './db-messages'
import { ensureStoredDocumentPdf } from './pdf/service'
import { issueBlockers, ivaIncluidoOf } from './simplified'
import { documentHref, isDocKind, requiresCustomer, type DocKind } from './kinds'
import { buildCreditNoteDraft, buildInvoiceFromDeliveryNotes, buildInvoiceFromQuote, deliveryGroupProblem, type NewDraft, type SourceHeader, type SourceLine } from './drafts'
import { isRectificationCode, validateReason, type RectificationCode } from './rectification'
import { getConversions } from './queries'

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

export type CustomerHit = {
  id: string
  legal_name: string
  nif: string | null
  country_code: string
  // Condiciones de pago propias; null = usar las de la empresa.
  payment_terms_days?: number | null
}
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
async function writeDraft(tenantId: string, draft: ParsedDraft, kind: DocKind): Promise<SaveResult> {
  const supabase = await createClient()
  const header = {
    customer_id: draft.customer_id,
    invoice_type: draft.invoice_type,
    operation_date: draft.operation_date,
    due_date: draft.due_date,
    discount_pct: draft.discount_pct,
    irpf_rate: draft.irpf_rate,
    notes: draft.notes,
    rectification_reason: draft.rectification_reason,
    rectification_type: kind === 'credit_note' ? 'I' : null,
  }

  let documentId: string
  let isNew = false

  if (draft.id === null) {
    const { data, error } = await supabase
      .from('documents')
      .insert({ ...header, tenant_id: tenantId, doc_type: kind, status: 'draft' })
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
      .eq('doc_type', kind)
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

  revalidatePath(documentHref(kind))
  revalidatePath(documentHref(kind, documentId))
  revalidatePath('/dashboard')
  return { ok: true, id: documentId, isNew, totals, breakdown }
}

// Tipo de documento del borrador. Por defecto factura (compatibilidad con el editor de facturas).
function kindOfInput(input: unknown): DocKind {
  const raw = typeof input === 'object' && input !== null && 'kind' in input ? String((input as { kind: unknown }).kind) : 'invoice'
  return isDocKind(raw) ? raw : 'invoice'
}

export async function saveDraft(input: unknown): Promise<SaveResult> {
  const tenantId = await requireTenantId()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }

  const kind = kindOfInput(input)
  const parsed = parseDraft(input, kind)
  if (!parsed.ok) return { ok: false, error: 'Revisa los campos marcados.', fieldErrors: parsed.errors }

  // Presupuestos y albaranes siempre llevan cliente.
  if (requiresCustomer(kind, parsed.data.invoice_type) && !parsed.data.customer_id) {
    return { ok: false, error: 'Selecciona un cliente.', fieldErrors: { customer_id: ['Selecciona un cliente.'] } }
  }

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

  return writeDraft(tenantId, parsed.data, kind)
}

export async function issueInvoice(input: unknown): Promise<ActionResult> {
  const tenantId = await requireTenantId()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }

  const parsed = issueSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos no válidos.' }

  const supabase = await createClient()
  const { data: current } = await supabase
    .from('documents')
    .select('id, status, legacy_table, doc_type, invoice_type, customer_id, rectified_document_id, rectification_reason')
    .eq('id', parsed.data.id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!current) return { ok: false, error: 'El documento no existe o no tienes acceso.' }
  if (current.status !== 'draft' || current.legacy_table) {
    return { ok: false, error: 'Este documento ya está emitido.' }
  }
  const kind = kindOfRow(current.doc_type)

  if (kind === 'invoice') {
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
  } else {
    const problem = nonInvoiceIssueProblem(kind, current)
    if (problem) return { ok: false, error: problem }
  }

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
    await ensureStoredDocumentPdf(tenantId, parsed.data.id)
  } catch (pdfError) {
    console.error('issue: pdf generation failed', parsed.data.id, pdfError)
    pdfFailed = true
  }

  revalidatePath(documentHref(kind))
  revalidatePath(detailPath(kind, parsed.data.id))
  revalidatePath('/dashboard')
  redirect(`${detailPath(kind, parsed.data.id)}?flash=${issuedFlash(kind, pdfFailed)}`)
}

export async function deleteDraft(id: string): Promise<ActionResult> {
  const tenantId = await requireTenantId()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }

  const supabase = await createClient()
  const { data: current } = await supabase
    .from('documents')
    .select('id, status, legacy_table, doc_type')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!current) return { ok: false, error: 'La factura no existe o no tienes acceso.' }
  if (current.status !== 'draft' || current.legacy_table) {
    return { ok: false, error: 'Sólo se pueden eliminar borradores.' }
  }

  const { error: linesError } = await supabase.from('document_lines').delete().eq('document_id', id)
  if (linesError) return { ok: false, error: friendlyDbError(linesError.message, 'No se pudo eliminar el borrador.') }

  const { error } = await supabase.from('documents').delete().eq('id', id).eq('tenant_id', tenantId)
  if (error) return { ok: false, error: friendlyDbError(error.message, 'No se pudo eliminar el borrador.') }

  const kind = kindOfRow(current.doc_type)
  revalidatePath(documentHref(kind))
  revalidatePath('/dashboard')
  redirect(`${documentHref(kind)}?flash=${deletedFlash(kind)}`)
}

// Crea un borrador copiando cliente, cabecera y líneas (sin fechas ni número). Conserva el tipo de documento.
export async function duplicateInvoice(id: string): Promise<ActionResult> {
  const tenantId = await requireTenantId()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }

  const supabase = await createClient()
  const { data: source } = await supabase
    .from('documents')
    .select('customer_id, doc_type, invoice_type, discount_pct, irpf_rate, notes, project_id, rectified_document_id, rectification_reason, rectification_type')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!source) return { ok: false, error: 'La factura no existe o no tienes acceso.' }

  const { data: lines, error: linesError } = await supabase
    .from('document_lines')
    .select('product_id, description, quantity, unit_price, discount_pct, vat_rate, surcharge_rate, position')
    .eq('document_id', id)
    .order('position', { ascending: true })
  if (linesError) return { ok: false, error: 'No se pudieron leer las líneas.' }

  const kind = kindOfRow(source.doc_type)
  const { data: created, error } = await supabase
    .from('documents')
    .insert({
      tenant_id: tenantId,
      doc_type: source.doc_type,
      status: 'draft',
      customer_id: source.customer_id,
      invoice_type: source.invoice_type,
      discount_pct: source.discount_pct,
      irpf_rate: source.irpf_rate,
      notes: source.notes,
      project_id: source.project_id,
      rectified_document_id: source.rectified_document_id,
      rectification_reason: source.rectification_reason,
      rectification_type: source.rectification_type,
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

  revalidatePath(documentHref(kind))
  redirect(`${detailPath(kind, created.id)}?flash=${duplicatedFlash(kind)}`)
}

// ---------- Búsquedas para los pickers ----------

export async function searchCustomers(query: string): Promise<CustomerHit[]> {
  const tenantId = await requireTenantId()
  if (!tenantId) return []
  const term = query.replace(/[,()"\\%_*]/g, '').trim().slice(0, 80)
  const supabase = await createClient()
  let request = supabase
    .from('customers')
    .select('id, legal_name, nif, country_code, payment_terms_days')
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

// ---------- Helpers por tipo de documento ----------

function kindOfRow(docType: string | null | undefined): DocKind {
  return docType && isDocKind(docType) ? docType : 'invoice'
}

function detailPath(kind: DocKind, id: string): string {
  return documentHref(kind, id)
}

function issuedFlash(kind: DocKind, pdfFailed: boolean): string {
  const base = { invoice: 'factura-emitida', credit_note: 'rectificativa-emitida', quote: 'presupuesto-emitido', delivery_note: 'albaran-emitido' }[kind]
  return pdfFailed ? `${base}-pdf` : base
}

function deletedFlash(kind: DocKind): string {
  return { invoice: 'factura-eliminada', credit_note: 'rectificativa-eliminada', quote: 'presupuesto-eliminado', delivery_note: 'albaran-eliminado' }[kind]
}

function duplicatedFlash(kind: DocKind): string {
  return { invoice: 'factura-duplicada', credit_note: 'rectificativa-duplicada', quote: 'presupuesto-duplicado', delivery_note: 'albaran-duplicado' }[kind]
}

// Requisitos de emisión de presupuestos, albaranes y rectificativas (la BD vuelve a validarlos).
function nonInvoiceIssueProblem(
  kind: DocKind,
  current: { customer_id: string | null; rectified_document_id: string | null; rectification_reason: string | null }
): string | null {
  if (requiresCustomer(kind, null) && !current.customer_id) return 'Selecciona un cliente antes de emitir.'
  if (kind === 'credit_note') {
    if (!current.rectified_document_id) return 'La rectificativa debe referirse a una factura emitida.'
    return validateReason(current.rectification_reason ?? '')
  }
  return null
}

// ---------- Creación de documentos a partir de otros ----------

// Inserta un borrador con sus líneas a partir de un constructor. Si falla alguna línea, se deshace la cabecera.
async function insertDraftFromBuilder(tenantId: string, kind: DocKind, draft: NewDraft): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const supabase = await createClient()
  const h = draft.header
  const { data: created, error } = await supabase
    .from('documents')
    .insert({
      tenant_id: tenantId,
      doc_type: kind,
      status: 'draft',
      customer_id: h.customer_id,
      invoice_type: h.invoice_type,
      discount_pct: h.discount_pct,
      irpf_rate: h.irpf_rate,
      notes: h.notes,
      project_id: h.project_id,
      rectified_document_id: h.rectified_document_id,
      rectification_reason: h.rectification_reason,
      rectification_type: h.rectification_type,
      due_date: h.due_date,
      operation_date: h.operation_date,
    })
    .select('id')
    .single()
  if (error || !created) {
    console.error('insertDraftFromBuilder', error?.code)
    return { ok: false, error: 'No se pudo crear el borrador.' }
  }

  if (draft.lines.length > 0) {
    const { error: linesError } = await supabase.from('document_lines').insert(
      draft.lines.map((line, index) => ({
        tenant_id: tenantId,
        document_id: created.id,
        position: finalPosition(index),
        product_id: line.product_id,
        description: line.description,
        quantity: line.quantity,
        unit_price: line.unit_price,
        discount_pct: line.discount_pct,
        vat_rate: line.vat_rate,
        surcharge_rate: line.surcharge_rate,
      }))
    )
    if (linesError) {
      console.error('insertDraftFromBuilder lines', linesError.code)
      await supabase.from('documents').delete().eq('id', created.id)
      return { ok: false, error: friendlyDbError(linesError.message, 'No se pudieron copiar las líneas.') }
    }
  }
  return { ok: true, id: created.id }
}

// Vínculo de conversión (presupuesto -> factura/albarán, albarán -> factura).
async function linkDocuments(tenantId: string, fromIds: string[], toId: string): Promise<boolean> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('document_links')
    .insert(fromIds.map((from) => ({ tenant_id: tenantId, from_document_id: from, to_document_id: toId })))
  if (error) console.error('linkDocuments', error.code)
  return !error
}

type SourceRow = {
  id: string
  doc_type: string
  status: string
  legacy_table: string | null
  customer_id: string | null
  invoice_type: string | null
  discount_pct: number
  irpf_rate: number
  notes: string | null
  project_id: string | null
  full_number: string | null
  issue_date: string | null
}

type LoadedSource = { row: SourceRow; lines: SourceLine[] }

async function loadSource(tenantId: string, id: string): Promise<LoadedSource | null> {
  const supabase = await createClient()
  const { data: row } = await supabase
    .from('documents')
    .select('id, doc_type, status, legacy_table, customer_id, invoice_type, discount_pct, irpf_rate, notes, project_id, full_number, issue_date')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!row) return null
  const { data: lines } = await supabase
    .from('document_lines')
    .select('product_id, description, quantity, unit_price, discount_pct, vat_rate, surcharge_rate')
    .eq('document_id', id)
    .order('position', { ascending: true })
  return {
    row: { ...row, discount_pct: Number(row.discount_pct), irpf_rate: Number(row.irpf_rate) },
    lines: (lines ?? []).map((line) => ({
      product_id: line.product_id,
      description: line.description,
      quantity: Number(line.quantity),
      unit_price: Number(line.unit_price),
      discount_pct: Number(line.discount_pct),
      vat_rate: Number(line.vat_rate),
      surcharge_rate: Number(line.surcharge_rate),
    })),
  }
}

function sourceHeaderOf(row: SourceRow): SourceHeader {
  return {
    id: row.id,
    full_number: row.full_number,
    issue_date: row.issue_date,
    invoice_type: row.invoice_type,
    customer_id: row.customer_id,
    discount_pct: row.discount_pct,
    irpf_rate: row.irpf_rate,
    notes: row.notes,
    project_id: row.project_id,
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Rectificativa de una factura emitida. Mismas líneas con cantidad negativa; el usuario la ajusta en el editor.
export async function createCreditNote(input: {
  sourceId: string
  type: RectificationCode
  reason: string
  mode: 'full' | 'partial'
}): Promise<ActionResult> {
  const tenantId = await requireTenantId()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }

  const reasonError = validateReason(input.reason)
  if (reasonError) return { ok: false, error: reasonError }
  if (!isRectificationCode(input.type)) return { ok: false, error: 'Tipo de rectificación no válido.' }

  const source = await loadSource(tenantId, input.sourceId)
  if (!source) return { ok: false, error: 'La factura no existe o no tienes acceso.' }
  if (source.row.doc_type !== 'invoice') return { ok: false, error: 'Sólo se puede rectificar una factura.' }
  if (source.row.status === 'draft') return { ok: false, error: 'Emite la factura antes de rectificarla.' }
  if (source.row.legacy_table) return { ok: false, error: 'Las facturas históricas se rectifican desde la aplicación anterior.' }

  const draft = buildCreditNoteDraft({
    source: sourceHeaderOf(source.row),
    lines: source.lines,
    chosen: input.type,
    reason: input.reason,
  })
  const created = await insertDraftFromBuilder(tenantId, 'credit_note', draft)
  if (!created.ok) return created

  revalidatePath('/facturas')
  redirect(`${documentHref('credit_note', created.id)}?flash=${input.mode === 'partial' ? 'rectificativa-creada-parcial' : 'rectificativa-creada'}`)
}

// Presupuesto -> factura o albarán. Crea un borrador con sus líneas y enlaza el presupuesto.
export async function convertQuote(input: { id: string; target: 'invoice' | 'delivery_note' }): Promise<ActionResult> {
  const tenantId = await requireTenantId()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }
  if (!UUID_RE.test(input.id)) return { ok: false, error: 'Presupuesto no válido.' }

  const source = await loadSource(tenantId, input.id)
  if (!source) return { ok: false, error: 'El presupuesto no existe o no tienes acceso.' }
  if (source.row.doc_type !== 'quote') return { ok: false, error: 'Sólo se pueden convertir presupuestos.' }
  if (source.row.status === 'draft') return { ok: false, error: 'Emite el presupuesto antes de convertirlo.' }
  if (!source.row.customer_id) return { ok: false, error: 'El presupuesto necesita cliente.' }

  const draft = buildInvoiceFromQuote({ source: sourceHeaderOf(source.row), lines: source.lines })
  if (input.target === 'delivery_note') draft.header.invoice_type = null
  const created = await insertDraftFromBuilder(tenantId, input.target, draft)
  if (!created.ok) return created
  await linkDocuments(tenantId, [source.row.id], created.id)

  revalidatePath('/presupuestos')
  revalidatePath(detailPath('quote', source.row.id))
  redirect(`${detailPath(input.target, created.id)}?flash=documento-creado-desde-presupuesto`)
}

// Varios albaranes del mismo cliente -> una factura. Una línea de encabezado por albarán.
export async function invoiceDeliveryNotes(input: { ids: string[] }): Promise<ActionResult> {
  const tenantId = await requireTenantId()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }

  const ids = [...new Set(input.ids)]
  if (ids.length === 0) return { ok: false, error: 'Selecciona al menos un albarán.' }
  if (ids.some((id) => !UUID_RE.test(id))) return { ok: false, error: 'Albarán no válido.' }

  const loadedAll = await Promise.all(ids.map((id) => loadSource(tenantId, id)))
  const loaded = loadedAll.filter((s): s is LoadedSource => s !== null)
  if (loaded.length !== ids.length) return { ok: false, error: 'Algún albarán no existe o no tienes acceso.' }
  if (loaded.some((s) => s.row.doc_type !== 'delivery_note')) return { ok: false, error: 'Sólo se pueden facturar albaranes.' }

  const conversions = await getConversions(ids)
  const problem = deliveryGroupProblem(
    loaded.map((s) => ({ customer_id: s.row.customer_id, invoiced: conversions[s.row.id]?.invoiced === true, status: s.row.status }))
  )
  if (problem) return { ok: false, error: problem }

  const draft = buildInvoiceFromDeliveryNotes({
    notes: loaded.map((s) => ({ source: sourceHeaderOf(s.row), lines: s.lines })),
  })
  const created = await insertDraftFromBuilder(tenantId, 'invoice', draft)
  if (!created.ok) return created
  await linkDocuments(tenantId, ids, created.id)

  revalidatePath('/albaranes')
  revalidatePath('/facturas')
  redirect(`${documentHref('invoice', created.id)}?flash=factura-creada-desde-albaranes`)
}

// Presupuesto: aceptado, rechazado o de vuelta a pendiente (emitido). La BD valida las transiciones.
export async function setQuoteStatus(input: { id: string; status: 'issued' | 'accepted' | 'rejected' }): Promise<ActionResult> {
  const tenantId = await requireTenantId()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }
  if (!UUID_RE.test(input.id)) return { ok: false, error: 'Presupuesto no válido.' }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('documents')
    .update({ status: input.status })
    .eq('id', input.id)
    .eq('tenant_id', tenantId)
    .eq('doc_type', 'quote')
    .neq('status', 'draft')
    .select('id')
    .maybeSingle()
  if (error) return { ok: false, error: friendlyDbError(error.message, 'No se pudo cambiar el estado del presupuesto.') }
  if (!data) return { ok: false, error: 'El presupuesto no existe, está en borrador o no tienes acceso.' }

  revalidatePath('/presupuestos')
  revalidatePath(detailPath('quote', input.id))
  return { ok: true }
}
