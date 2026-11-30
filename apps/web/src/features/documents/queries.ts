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
  invoice_type: string | null
  customer: { legal_name: string } | null
  tax_base: number
  vat_total: number
  total: number
  legacy_table: string | null
}

const LIST_COLUMNS =
  'id, status, full_number, issue_date, customer_name, invoice_type, tax_base, vat_total, total, legacy_table, customer:customers(legal_name)'

// Aplica los mismos filtros a cualquier consulta de documentos.
function applyFilters<Q extends { eq: (c: string, v: string) => Q; neq: (c: string, v: string) => Q; gte: (c: string, v: string) => Q; lte: (c: string, v: string) => Q; or: (f: string) => Q }>(
  query: Q,
  tenantId: string,
  filters: InvoiceFilters
): Q {
  let q = query.eq('tenant_id', tenantId).eq('doc_type', 'invoice')
  if (filters.estado === 'borradores') q = q.eq('status', 'draft')
  if (filters.estado === 'emitidas') q = q.neq('status', 'draft')
  if (filters.desde) q = q.gte('issue_date', filters.desde)
  if (filters.hasta) q = q.lte('issue_date', filters.hasta)
  if (filters.cliente) q = q.eq('customer_id', filters.cliente)
  if (filters.q) {
    const term = `%${filters.q}%`
    q = q.or(`full_number.ilike.${term},customer_name.ilike.${term}`)
  }
  return q
}

export async function listInvoices(tenantId: string, filters: InvoiceFilters) {
  const supabase = await createClient()
  const from = (filters.page - 1) * PAGE_SIZE
  const to = from + PAGE_SIZE - 1

  const base = supabase.from('documents').select(LIST_COLUMNS, { count: 'exact' })
  const { data, count, error } = await applyFilters(base, tenantId, filters)
    .order('issue_date', { ascending: false, nullsFirst: true })
    .order('created_at', { ascending: false })
    .range(from, to)
  if (error) throw new Error(`No se pudieron cargar las facturas: ${error.message}`)

  const items = (data ?? []) as InvoiceListItem[]
  const ids = items.map((item) => item.id)
  const balances = await getBalances(ids)

  return { items, total: count ?? 0, balances }
}

// Suma del conjunto filtrado (no sólo de la página).
export async function sumInvoices(tenantId: string, filters: InvoiceFilters) {
  const supabase = await createClient()
  const base = supabase.from('documents').select('tax_base, vat_total, total')
  const { data, error } = await applyFilters(base, tenantId, filters)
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
    .select('default_irpf_rate, default_vat_rate, entity_type, simplified_invoice_limit')
    .eq('id', tenantId)
    .single()
  if (error) throw new Error(`No se pudo cargar la configuración de facturación: ${error.message}`)
  return {
    defaultIrpfRate: Number(data.default_irpf_rate),
    defaultVatRate: Number(data.default_vat_rate),
    simplifiedLimit: Number(data.simplified_invoice_limit),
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
