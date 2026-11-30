// Estado visual de una factura. Función pura, sin dependencias de UI.
export type StatusTone = 'draft' | 'issued' | 'accepted' | 'paid' | 'pending' | 'rejected' | 'cancelled'

// Una factura emitida se muestra como Cobrada (saldo 0) o Pendiente (saldo > 0) cuando se conoce el saldo.
export function invoiceTone(status: string, balance?: number | null): { label: string; tone: StatusTone } {
  if (status === 'draft') return { label: 'Borrador', tone: 'draft' }
  if (status === 'rejected') return { label: 'Rechazada', tone: 'rejected' }
  if (status === 'cancelled') return { label: 'Anulada', tone: 'cancelled' }
  if (status === 'accepted') return { label: 'Aceptada', tone: 'accepted' }
  if (status === 'issued') {
    if (balance === undefined || balance === null) return { label: 'Emitida', tone: 'issued' }
    return balance <= 0.005 ? { label: 'Cobrada', tone: 'paid' } : { label: 'Pendiente', tone: 'pending' }
  }
  return { label: status, tone: 'cancelled' }
}
