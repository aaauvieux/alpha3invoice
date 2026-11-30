// Filtros y paginación del listado de pagos a proveedores. Funciones puras.
import { isValidDateOnly } from '../../lib/dates'
import { PAYMENT_METHODS } from '../payments/status'

export const SUPPLIER_PAYMENT_PAGE_SIZE = 25
export const SUPPLIER_PAYMENT_STATUSES = ['todos', 'active', 'cancelled'] as const
type SupplierPaymentStatus = (typeof SUPPLIER_PAYMENT_STATUSES)[number]

export type SupplierPaymentFilters = {
  desde: string
  hasta: string
  supplierId: string
  method: string
  status: SupplierPaymentStatus
  page: number
}

type Raw = Partial<Record<'desde' | 'hasta' | 'proveedor' | 'medio' | 'estado' | 'page', string | undefined>>

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function parseSupplierPaymentFilters(raw: Raw): SupplierPaymentFilters {
  const methods = PAYMENT_METHODS.map((m) => m.value as string)
  const page = Number.parseInt(raw.page ?? '1', 10)
  return {
    desde: raw.desde && isValidDateOnly(raw.desde) ? raw.desde : '',
    hasta: raw.hasta && isValidDateOnly(raw.hasta) ? raw.hasta : '',
    supplierId: raw.proveedor && UUID.test(raw.proveedor) ? raw.proveedor : '',
    method: raw.medio && methods.includes(raw.medio) ? raw.medio : '',
    status: (SUPPLIER_PAYMENT_STATUSES as readonly string[]).includes(raw.estado ?? '') ? (raw.estado as SupplierPaymentStatus) : 'todos',
    page: Number.isFinite(page) && page > 0 ? page : 1,
  }
}

export function supplierPaymentListHref(current: SupplierPaymentFilters, overrides: Partial<SupplierPaymentFilters> = {}): string {
  const next = { ...current, ...overrides }
  const params = new URLSearchParams()
  if (next.desde) params.set('desde', next.desde)
  if (next.hasta) params.set('hasta', next.hasta)
  if (next.supplierId) params.set('proveedor', next.supplierId)
  if (next.method) params.set('medio', next.method)
  if (next.status !== 'todos') params.set('estado', next.status)
  if (next.page > 1) params.set('page', String(next.page))
  const query = params.toString()
  return query ? `/pagos?${query}` : '/pagos'
}
