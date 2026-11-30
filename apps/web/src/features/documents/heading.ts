// Líneas de encabezado en albaranes facturados: texto en negrita sin importe.
// Convención: cantidad 0 y precio 0. No hay columna de tipo de línea en la BD.

import { formatDateOnly } from '../../lib/dates'

export function isHeadingLine(line: { quantity: number; unit_price: number }): boolean {
  return line.quantity === 0 && line.unit_price === 0
}

// "Albarán A2026-0001 del 03/03/2026" (fecha de emisión del albarán).
export function deliveryHeadingText(fullNumber: string, issueDate: string | null): string {
  const date = issueDate ? formatDateOnly(issueDate, 'short') : 'sin fecha'
  return `Albarán ${fullNumber} del ${date}`
}
