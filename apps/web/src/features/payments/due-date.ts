// Vencimiento de una factura: fecha de emisión + condiciones de pago (cliente, o empresa si el cliente no tiene). Solo día.
import { addDaysYmd } from '../documents/validity'

export const PAYMENT_TERMS_OPTIONS = [0, 15, 30, 45, 60, 90] as const
export const MAX_PAYMENT_TERMS = 365

// Condiciones efectivas: las del cliente si las tiene (0 incluido), si no las de la empresa.
export function effectiveTerms(customerTerms: number | null, companyTerms: number): number {
  return customerTerms ?? companyTerms
}

// Vencimiento sugerido. Null si no hay fecha de emisión.
export function suggestedDueDate(issueYmd: string | null, terms: number): string | null {
  if (!issueYmd) return null
  return addDaysYmd(issueYmd, terms)
}

export function isValidTerms(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= MAX_PAYMENT_TERMS
}
