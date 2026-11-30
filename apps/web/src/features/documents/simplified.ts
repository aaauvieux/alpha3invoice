// Reglas de la factura simplificada (F2). Funciones puras, sin dependencias de UI ni de BD.
// La BD es la autoridad: estas reglas sirven para avisar antes y explicar el bloqueo.

export const LIMIT_GENERAL = 400
export const LIMIT_ACTIVITY = 3000
export const SIMPLIFIED_LIMITS = [LIMIT_GENERAL, LIMIT_ACTIVITY] as const
export type SimplifiedLimit = (typeof SIMPLIFIED_LIMITS)[number]

export function isSimplifiedLimit(value: number): value is SimplifiedLimit {
  return (SIMPLIFIED_LIMITS as readonly number[]).includes(value)
}

// Importe en euros sin decimales, con separador de miles de es-ES (3.000 €).
const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, useGrouping: 'always' })

export function formatEurosWhole(amount: number): string {
  return euros.format(amount).replace(/\u00a0/g, ' ')
}

// Importe con IVA incluido: base + cuota de IVA + recargo. El IRPF no entra en el cálculo del límite.
export function ivaIncluidoOf(totals: { taxBase: number; vatTotal: number; surchargeTotal: number }): number {
  return Math.round((totals.taxBase + totals.vatTotal + totals.surchargeTotal) * 100) / 100
}

// Compara en céntimos para evitar errores de coma flotante.
export function exceedsLimit(ivaIncluido: number, limit: number): boolean {
  return Math.round(ivaIncluido * 100) > Math.round(limit * 100)
}

export function limitMessage(limit: number): string {
  return `La factura simplificada no puede superar ${formatEurosWhole(limit)} (IVA incluido). Emite una factura completa.`
}

export const FULL_INVOICE_HINT = 'Si el cliente necesita deducirse el IVA, emite una factura completa.'

export type IssueBlock = { field: 'customer_id' | 'invoice_type'; message: string }

// Motivos por los que no se puede emitir con los datos actuales. Lista vacía = se puede emitir.
// ivaIncluido null = totales aún incompletos: no se bloquea por importe (lo valida la BD al emitir).
export function issueBlockers(input: {
  invoiceType: 'F1' | 'F2'
  customerId: string | null
  ivaIncluido: number | null
  limit: number
}): IssueBlock[] {
  const blocks: IssueBlock[] = []
  if (input.invoiceType === 'F1' && !input.customerId) {
    blocks.push({ field: 'customer_id', message: 'Una factura completa (F1) necesita cliente.' })
  }
  if (input.invoiceType === 'F2' && input.ivaIncluido !== null && exceedsLimit(input.ivaIncluido, input.limit)) {
    blocks.push({ field: 'invoice_type', message: limitMessage(input.limit) })
  }
  return blocks
}

// Etiqueta del cliente en listados y vistas: sin cliente, factura a consumidor final.
export function customerLabel(name: string | null | undefined): string {
  const trimmed = name?.trim()
  return trimmed ? trimmed : 'Cliente final'
}
