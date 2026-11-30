// Estados de cobro de facturas y de recibos. Funciones puras. Colores según docs/DESIGN.md.

export type PaymentStatus = 'pending' | 'partial' | 'paid' | 'overdue'

export type ToneInfo = { label: string; tone: 'pending' | 'partial' | 'paid' | 'overdue' | 'cancelled' | 'applied' }

// Estado de cobro de una factura (payment_status de document_balances, calculado con fecha de Madrid).
export function paymentStatusBadge(status: string | null | undefined): ToneInfo {
  switch (status) {
    case 'paid':
      return { label: 'Cobrada', tone: 'paid' }
    case 'partial':
      return { label: 'Parcial', tone: 'partial' }
    case 'overdue':
      return { label: 'Vencida', tone: 'overdue' }
    default:
      return { label: 'Pendiente', tone: 'pending' }
  }
}

// Estado de un cobro (recibo).
export function receiptStatusBadge(status: string): ToneInfo {
  return status === 'cancelled' ? { label: 'Anulado', tone: 'cancelled' } : { label: 'Activo', tone: 'applied' }
}

export const PAYMENT_METHODS = [
  { value: 'transfer', label: 'Transferencia' },
  { value: 'cash', label: 'Efectivo' },
  { value: 'card', label: 'Tarjeta' },
  { value: 'direct_debit', label: 'Domiciliación' },
  { value: 'bizum', label: 'Bizum' },
  { value: 'other', label: 'Otro' },
] as const

export function methodLabel(value: string): string {
  return PAYMENT_METHODS.find((method) => method.value === value)?.label ?? value
}
