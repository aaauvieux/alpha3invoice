// Mensaje y enlaces para compartir una factura. Funciones puras, sin dependencias de servidor.

import { formatCurrency } from '../../../lib/format'
import { formatTimestamp } from '../../../lib/dates'

export type ShareMessageInput = {
  customerName: string | null
  fullNumber: string
  total: number
  url: string
  // null cuando el enlace es externo (factura histórica) y no caduca.
  expiresAt: Date | null
  companyName: string
}

// Intl usa un espacio no separable (U+00A0) antes del €; en un mensaje copiado conviene un espacio normal.
function plainSpaces(text: string): string {
  return text.replace(/ /g, ' ')
}

// Texto del mensaje. Los nombres vacíos se omiten sin dejar espacios raros.
export function buildShareMessage(input: ShareMessageInput): string {
  const greeting = input.customerName?.trim() ? `Hola ${input.customerName.trim()},` : 'Hola,'
  const validity = input.expiresAt ? ` (disponible hasta ${formatTimestamp(input.expiresAt)})` : ''
  return [
    greeting,
    `te envío la factura ${input.fullNumber} por importe de ${plainSpaces(formatCurrency(input.total))}.`,
    `Puedes descargarla aquí: ${input.url}${validity}.`,
    `Un saludo, ${input.companyName}.`,
  ].join(' ')
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`
}

export function buildMailtoUrl(input: { to: string | null; subject: string; body: string }): string {
  // El destinatario se deja sin codificar para que el cliente de correo lo reconozca.
  const recipient = input.to?.trim() ?? ''
  return `mailto:${recipient}?subject=${encodeURIComponent(input.subject)}&body=${encodeURIComponent(input.body)}`
}

export function invoiceSubject(fullNumber: string): string {
  return `Factura ${fullNumber}`
}
