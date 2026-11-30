// Estados visibles de presupuestos, albaranes y rectificativas. Funciones puras.

export type BadgeTone = 'draft' | 'pending' | 'accepted' | 'rejected' | 'expired' | 'converted' | 'invoiced' | 'corrective'

export type Badge = { label: string; tone: BadgeTone }

// Presupuesto: borrador, pendiente (emitido sin respuesta), aceptado, rechazado o caducado (pendiente con validez vencida).
// "Convertido" se indica aparte (existe un vínculo al convertirlo), no sustituye al estado.
export function quoteBadge(input: { status: string; validUntil: string | null; todayYmd: string }): Badge {
  if (input.status === 'draft') return { label: 'Borrador', tone: 'draft' }
  if (input.status === 'accepted') return { label: 'Aceptado', tone: 'accepted' }
  if (input.status === 'rejected') return { label: 'Rechazado', tone: 'rejected' }
  if (input.status === 'issued' && input.validUntil !== null && input.validUntil < input.todayYmd) {
    return { label: 'Caducado', tone: 'expired' }
  }
  if (input.status === 'issued') return { label: 'Pendiente', tone: 'pending' }
  return { label: input.status, tone: 'draft' }
}

export function convertedBadge(): Badge {
  return { label: 'Convertido', tone: 'converted' }
}

// Albarán: borrador, pendiente de facturar (emitido sin factura) o facturado (vinculado a una factura).
export function deliveryBadge(input: { status: string; invoiced: boolean }): Badge {
  if (input.status === 'draft') return { label: 'Borrador', tone: 'draft' }
  if (input.invoiced) return { label: 'Facturado', tone: 'invoiced' }
  return { label: 'Pendiente de facturar', tone: 'pending' }
}

// Rectificativa: borrador o emitida (siempre en negativo).
export function creditNoteBadge(status: string): Badge {
  if (status === 'draft') return { label: 'Borrador', tone: 'draft' }
  return { label: 'Rectificativa', tone: 'corrective' }
}

// Filtros de presupuestos por pestaña. "Caducados" aparecen en Pendientes y se marcan aparte.
export const QUOTE_TABS = ['draft', 'pending', 'accepted', 'rejected', 'all'] as const
export type QuoteTab = (typeof QUOTE_TABS)[number]

export function quoteMatchesTab(tab: QuoteTab, input: { status: string }): boolean {
  if (tab === 'all') return true
  if (tab === 'draft') return input.status === 'draft'
  if (tab === 'pending') return input.status === 'issued'
  if (tab === 'accepted') return input.status === 'accepted'
  return input.status === 'rejected'
}

export const DELIVERY_TABS = ['draft', 'pending', 'invoiced', 'all'] as const
export type DeliveryTab = (typeof DELIVERY_TABS)[number]

export function deliveryMatchesTab(tab: DeliveryTab, input: { status: string; invoiced: boolean }): boolean {
  if (tab === 'all') return true
  if (tab === 'draft') return input.status === 'draft'
  if (tab === 'invoiced') return input.status !== 'draft' && input.invoiced
  return input.status !== 'draft' && !input.invoiced
}
