import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { isValidDateOnly, monthRange } from '@/lib/dates'

export const PAGE_SIZE = 25

export const ESTADOS_FACTURA = ['borradores', 'emitidas', 'todas'] as const
export type EstadoFactura = (typeof ESTADOS_FACTURA)[number]

export type InvoiceFilters = {
  q: string
  estado: EstadoFactura
  desde: string // YYYY-MM-DD o ''
  hasta: string // YYYY-MM-DD o ''
  cliente: string // uuid o ''
  page: number
  // Vista del listado de facturas: facturas (por defecto), rectificativas o todas.
  vista?: string
  // Estado de cobro: pending | partial | paid | overdue (vacío = todos).
  cobro?: string
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function parseEstadoFactura(raw: string | undefined): EstadoFactura {
  return ESTADOS_FACTURA.includes(raw as EstadoFactura) ? (raw as EstadoFactura) : 'todas'
}

export function parseDateParam(raw: string | undefined): string {
  return raw && isValidDateOnly(raw) ? raw : ''
}

export function parseUuidParam(raw: string | undefined): string {
  return raw && UUID.test(raw) ? raw : ''
}

export function parsePage(raw: string | undefined): number {
  const value = Number.parseInt(raw ?? '1', 10)
  return Number.isFinite(value) && value > 0 ? value : 1
}

// Quita caracteres con significado en filtros PostgREST y comodines LIKE.
export function sanitizeSearch(raw: string | undefined): string {
  return (raw ?? '')
    .trim()
    .slice(0, 80)
    .replace(/[,()"\\%_*]/g, '')
    .trim()
}

export type InvoiceListItem = {
  id: string
  status: string
  full_number: string | null
  issue_date: string | null
  customer_name: string | null
  doc_type: string
  due_date: string | null
  invoice_type: string | null
  customer: { legal_name: string } | null
  tax_base: number
  vat_total: number
  total: number
  legacy_table: string | null
}

const LIST_COLUMNS =
  'id, doc_type, status, full_number, issue_date, due_date, customer_name, invoice_type, tax_base, vat_total, total, legacy_table, customer:customers(legal_name)'

// Pestañas de estado por tipo: presupuestos (Pendientes = emitidos), albaranes (Facturados / Pendientes de facturar).
export type ListTab = 'draft' | 'pending' | 'accepted' | 'rejected' | 'invoiced' | 'all'

// Identificador que nunca existe: se usa cuando un filtro de conjunto está vacío.
const NO_ID = '00000000-0000-0000-0000-000000000000'

// Documentos que ya tienen algún vínculo de conversión (presupuesto -> factura/albarán, albarán -> factura).
async function convertedIdSet(tenantId: string, invoicedOnly: boolean): Promise<string[]> {
  const supabase = await createClient()
  // La vista no expone tenant_id: el acceso se limita por RLS y los identificadores son UUID.
  let query = supabase.from('document_conversions').select('document_id')
  if (invoicedOnly) query = query.eq('invoiced', true)
  const { data, error } = await query
  if (error) throw new Error(`No se pudieron cargar las conversiones: ${error.message}`)
  return (data ?? []).map((row) => row.document_id ?? '').filter((id) => id !== '')
}

export async function listDocuments(
  tenantId: string,
  input: { docTypes: readonly string[]; filters: InvoiceFilters; tab?: ListTab }
) {
  const supabase = await createClient()
  const { filters, docTypes } = input
  const tab = input.tab ?? 'all'
  const from = (filters.page - 1) * PAGE_SIZE
  const to = from + PAGE_SIZE - 1

  // Filtro de pestaña previo a la consulta. Los conjuntos de conversión se resuelven antes.
  const needsInvoicedSet = tab === 'invoiced' || (tab === 'pending' && docTypes.includes('delivery_note'))
  const invoicedIds = needsInvoicedSet ? await convertedIdSet(tenantId, true) : []

  let query = supabase
    .from('documents')
    .select(LIST_COLUMNS, { count: 'exact' })
    .eq('tenant_id', tenantId)
    .in('doc_type', [...docTypes])
  query = applyStatusTab(query, tab, invoicedIds)
  if (filters.estado === 'borradores') query = query.eq('status', 'draft')
  if (filters.estado === 'emitidas') query = query.neq('status', 'draft')
  query = applyCommonFilters(query, filters)
  if (filters.cobro) query = query.in('id', await cobroIds(tenantId, filters.cobro))

  const { data, count, error } = await query
    .order('issue_date', { ascending: false, nullsFirst: true })
    .order('created_at', { ascending: false })
    .range(from, to)
  if (error) throw new Error(`No se pudieron cargar los documentos: ${error.message}`)

  const items = (data ?? []) as InvoiceListItem[]
  const ids = items.map((item) => item.id)
  const [balances, conversions, paymentStatuses] = await Promise.all([getBalances(ids), getConversions(ids), paymentStatusesOf(ids)])

  return { items, total: count ?? 0, balances, conversions, paymentStatuses }
}

// Compatibilidad: listado de facturas (doc_type invoice) con el filtro de estado de facturas.
export async function listInvoices(tenantId: string, filters: InvoiceFilters) {
  return listDocuments(tenantId, { docTypes: ['invoice'], filters })
}


// Filtros comunes (texto, fechas y cliente). Mismos en listado y suma.
// Genérico sólo en los métodos de Supabase usados; el tipo de la consulta se conserva.
function applyCommonFilters<
  Q extends {
    gte: (c: string, v: string) => Q
    lte: (c: string, v: string) => Q
    eq: (c: string, v: string) => Q
    or: (f: string) => Q
  },
>(query: Q, filters: InvoiceFilters): Q {
  let q = query
  if (filters.desde) q = q.gte('issue_date', filters.desde)
  if (filters.hasta) q = q.lte('issue_date', filters.hasta)
  if (filters.cliente) q = q.eq('customer_id', filters.cliente)
  if (filters.q) {
    const term = `%${filters.q}%`
    q = q.or(`full_number.ilike.${term},customer_name.ilike.${term}`)
  }
  return q
}

// Filtro de pestaña. Facturas: borradores/emitidas (estado). Presupuestos y albaranes: pestaña de estado.
function applyStatusTab<
  Q extends {
    eq: (c: string, v: string) => Q
    neq: (c: string, v: string) => Q
    in: (c: string, v: string[]) => Q
    not: (c: string, op: string, v: string) => Q
  },
>(query: Q, tab: ListTab, invoicedIds: string[]): Q {
  switch (tab) {
    case 'draft':
      return query.eq('status', 'draft')
    case 'pending':
      // Presupuestos: emitidos sin respuesta. Albaranes: emitidos sin factura.
      return invoicedIds.length > 0 ? query.eq('status', 'issued').not('id', 'in', `(${invoicedIds.join(',')})`) : query.eq('status', 'issued')
    case 'accepted':
      return query.eq('status', 'accepted')
    case 'rejected':
      return query.eq('status', 'rejected')
    case 'invoiced':
      return query.in('id', invoicedIds.length > 0 ? invoicedIds : [NO_ID])
    default:
      return query
  }
}

// Suma del conjunto filtrado (no sólo de la página).
export async function sumInvoices(tenantId: string, filters: InvoiceFilters, docTypes: readonly string[] = ['invoice']) {
  const supabase = await createClient()
  let query = supabase
    .from('documents')
    .select('tax_base, vat_total, total')
    .eq('tenant_id', tenantId)
    .in('doc_type', [...docTypes])
  if (filters.estado === 'borradores') query = query.eq('status', 'draft')
  if (filters.estado === 'emitidas') query = query.neq('status', 'draft')
  query = applyCommonFilters(query, filters)
  if (filters.cobro) query = query.in('id', await cobroIds(tenantId, filters.cobro))
  const { data, error } = await query
  if (error) throw new Error(`No se pudieron sumar las facturas: ${error.message}`)
  return (data ?? []).reduce(
    (acc, row) => ({
      taxBase: acc.taxBase + Number(row.tax_base),
      vatTotal: acc.vatTotal + Number(row.vat_total),
      total: acc.total + Number(row.total),
      count: acc.count + 1,
    }),
    { taxBase: 0, vatTotal: 0, total: 0, count: 0 }
  )
}

// Saldos de facturas y rectificativas (vista document_balances): total, pagado, rectificado y pendiente.
export async function getBalances(documentIds: string[]): Promise<Record<string, number>> {
  if (documentIds.length === 0) return {}
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('document_balances')
    .select('document_id, balance')
    .in('document_id', documentIds)
  if (error) throw new Error(`No se pudieron cargar los saldos: ${error.message}`)
  return Object.fromEntries((data ?? []).map((row) => [row.document_id ?? '', Number(row.balance ?? 0)]))
}

export type DocumentConversion = { convertedCount: number; targetNumbers: string[]; invoiced: boolean }

// Conversiones por documento (vista document_conversions).
export async function getConversions(documentIds: string[]): Promise<Record<string, DocumentConversion>> {
  if (documentIds.length === 0) return {}
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('document_conversions')
    .select('document_id, converted_count, target_numbers, invoiced')
    .in('document_id', documentIds)
  if (error) throw new Error(`No se pudieron cargar las conversiones: ${error.message}`)
  return Object.fromEntries(
    (data ?? []).map((row) => [
      row.document_id ?? '',
      {
        convertedCount: Number(row.converted_count ?? 0),
        targetNumbers: row.target_numbers ?? [],
        invoiced: row.invoiced === true,
      },
    ])
  )
}

// Saldo completo de una factura (pagado, rectificado y pendiente) para la vista de detalle.
export async function getDocumentBalance(documentId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('document_balances')
    .select('total, paid, rectified, balance, payment_status, due_date')
    .eq('document_id', documentId)
    .maybeSingle()
  if (error) throw new Error(`No se pudo cargar el saldo: ${error.message}`)
  if (!data) return null
  return {
    total: Number(data.total ?? 0),
    paid: Number(data.paid ?? 0),
    rectified: Number(data.rectified ?? 0),
    balance: Number(data.balance ?? 0),
    paymentStatus: data.payment_status,
    dueDate: data.due_date,
  }
}

// Rectificativas emitidas que apuntan a una factura (para "Rectificada por …").
export async function getRectifications(tenantId: string, documentId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('documents')
    .select('id, full_number, issue_date, total, status')
    .eq('tenant_id', tenantId)
    .eq('rectified_document_id', documentId)
    .eq('doc_type', 'credit_note')
    .order('issue_date', { ascending: true })
  if (error) throw new Error(`No se pudieron cargar las rectificativas: ${error.message}`)
  return (data ?? []).map((row) => ({
    id: row.id,
    full_number: row.full_number,
    issue_date: row.issue_date,
    total: Number(row.total),
    status: row.status,
  }))
}

// Documento de cualquier tipo del tenant (con su doc_type).
export async function getDocumentAny(tenantId: string, id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('documents')
    .select('*')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (error) throw new Error(`No se pudo cargar el documento: ${error.message}`)
  return data
}

export async function getInvoice(tenantId: string, id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('documents')
    .select('*')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .eq('doc_type', 'invoice')
    .maybeSingle()
  if (error) throw new Error(`No se pudo cargar la factura: ${error.message}`)
  return data
}

export async function getInvoiceLines(documentId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('document_lines')
    .select('id, position, product_id, description, quantity, unit_price, discount_pct, vat_rate, surcharge_rate, line_base')
    .eq('document_id', documentId)
    .order('position', { ascending: true })
  if (error) throw new Error(`No se pudieron cargar las líneas: ${error.message}`)
  return data ?? []
}

export async function getInvoiceBreakdown(documentId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('document_tax_breakdown')
    .select('vat_rate, surcharge_rate, base, vat_amount, surcharge_amount')
    .eq('document_id', documentId)
    .order('vat_rate', { ascending: true })
  if (error) throw new Error(`No se pudo cargar el desglose: ${error.message}`)
  return data ?? []
}

export async function getInvoiceBalance(documentId: string): Promise<number | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('document_balances')
    .select('balance')
    .eq('document_id', documentId)
    .maybeSingle()
  if (error) throw new Error(`No se pudo cargar el saldo: ${error.message}`)
  return data?.balance === undefined || data?.balance === null ? null : Number(data.balance)
}

// Tipos de IVA o recargo activos. tax_rates es global y de sólo lectura.
export async function listTaxRates(kind: 'vat' | 'surcharge') {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tax_rates')
    .select('id, label, rate')
    .eq('kind', kind)
    .eq('active', true)
    .order('sort_order', { ascending: true })
  if (error) throw new Error(`No se pudieron cargar los tipos de ${kind}: ${error.message}`)
  return data ?? []
}

// Clientes para el filtro del listado (activos, por nombre).
export async function listCustomerOptions(tenantId: string): Promise<{ id: string; legal_name: string }[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('customers')
    .select('id, legal_name')
    .eq('tenant_id', tenantId)
    .eq('active', true)
    .order('legal_name', { ascending: true })
  if (error) throw new Error(`No se pudieron cargar los clientes: ${error.message}`)
  return data ?? []
}

export async function getTenantBilling(tenantId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tenants')
    .select('default_irpf_rate, default_vat_rate, entity_type, simplified_invoice_limit, default_payment_terms_days')
    .eq('id', tenantId)
    .single()
  if (error) throw new Error(`No se pudo cargar la configuración de facturación: ${error.message}`)
  return {
    defaultIrpfRate: Number(data.default_irpf_rate),
    defaultVatRate: Number(data.default_vat_rate),
    simplifiedLimit: Number(data.simplified_invoice_limit),
    defaultPaymentTermsDays: Number(data.default_payment_terms_days),
    entityType: data.entity_type,
  }
}

export async function getMonthlyIssuedTotal(tenantId: string, todayYmd: string): Promise<number> {
  const supabase = await createClient()
  // Mes actual en Madrid (todayYmd = todayInMadrid()). No depende de la zona del proceso.
  const range = monthRange(todayYmd)
  if (!range) throw new Error('Fecha de referencia no válida.')
  const { first, last } = range
  const { data, error } = await supabase
    .from('documents')
    .select('total')
    .eq('tenant_id', tenantId)
    .eq('doc_type', 'invoice')
    .in('status', ['issued', 'accepted'])
    .gte('issue_date', first)
    .lte('issue_date', last)
  if (error) throw new Error(`No se pudo calcular la facturación del mes: ${error.message}`)
  return (data ?? []).reduce((sum, row) => sum + Number(row.total), 0)
}

export async function getPendingCollection(tenantId: string): Promise<number> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('document_balances')
    .select('balance')
    .eq('tenant_id', tenantId)
    .gt('balance', 0)
  if (error) throw new Error(`No se pudo calcular lo pendiente de cobro: ${error.message}`)
  return (data ?? []).reduce((sum, row) => sum + Number(row.balance ?? 0), 0)
}

// Estado de cobro de cada documento (vista document_balances). Vacío para borradores.
export async function paymentStatusesOf(documentIds: string[]): Promise<Record<string, string>> {
  if (documentIds.length === 0) return {}
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('document_balances')
    .select('document_id, payment_status')
    .in('document_id', documentIds)
  if (error) throw new Error(`No se pudo cargar el estado de cobro: ${error.message}`)
  return Object.fromEntries((data ?? []).map((row) => [row.document_id ?? '', row.payment_status ?? 'pending']))
}

// IDs de documentos con un estado de cobro concreto (filtro del listado y de la suma).
async function cobroIds(tenantId: string, status: string): Promise<string[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('document_balances').select('document_id').eq('tenant_id', tenantId).eq('payment_status', status)
  if (error) throw new Error(`No se pudo filtrar por estado de cobro: ${error.message}`)
  const ids = (data ?? []).map((row) => row.document_id ?? '').filter((id) => id !== '')
  return ids.length > 0 ? ids : [NO_ID]
}
