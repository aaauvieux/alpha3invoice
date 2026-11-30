import { formatIban } from '../../lib/validators/iban'
import { PAYMENT_TERMS_OPTIONS } from '../payments/due-date'
import { TERMS_CUSTOM } from './schema'

// Fila de app.customers -> valores de texto del formulario.
export type CustomerRowLike = {
  legal_name: string
  country_code: string
  country: string
  nif: string | null
  address_line: string | null
  city: string | null
  postal_code: string | null
  province: string | null
  email: string | null
  phone: string | null
  iban: string | null
  payment_terms_days?: number | null
  notes: string | null
}

// Plazo del cliente -> elección del desplegable ('' = empresa, opción fija o 'custom').
export function termsDefaults(days: number | null | undefined): { payment_terms: string; payment_terms_custom: string } {
  if (days === null || days === undefined) return { payment_terms: '', payment_terms_custom: '' }
  const fixed = (PAYMENT_TERMS_OPTIONS as readonly number[]).includes(days)
  return { payment_terms: fixed ? String(days) : TERMS_CUSTOM, payment_terms_custom: fixed ? '' : String(days) }
}

export function toFormDefaults(row: CustomerRowLike): Record<string, string> {
  const isSpain = row.country_code === 'ES'
  return {
    ...termsDefaults(row.payment_terms_days),
    legal_name: row.legal_name,
    country_code: isSpain ? 'ES' : 'XX',
    country: isSpain ? '' : row.country,
    nif: row.nif ?? '',
    address_line: row.address_line ?? '',
    city: row.city ?? '',
    postal_code: row.postal_code ?? '',
    province: row.province ?? '',
    email: row.email ?? '',
    phone: row.phone ?? '',
    iban: row.iban ? formatIban(row.iban) : '',
    notes: row.notes ?? '',
  }
}
