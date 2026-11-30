import { formatIban } from '../../lib/validators/iban'
import { termsDefaults } from '../customers/form-defaults'

// Fila de suppliers -> valores de texto del formulario. Condiciones null = contado (opción vacía).
export type SupplierRowLike = {
  legal_name: string
  nif: string | null
  country_code: string
  country: string
  address_line: string | null
  city: string | null
  postal_code: string | null
  province: string | null
  email: string | null
  phone: string | null
  iban: string | null
  payment_terms_days: number | null
  notes: string | null
}

export function toSupplierFormDefaults(row: SupplierRowLike): Record<string, string> {
  const isSpain = row.country_code === 'ES'
  return {
    legal_name: row.legal_name,
    nif: row.nif ?? '',
    country_code: isSpain ? 'ES' : 'XX',
    country: isSpain ? '' : row.country,
    address_line: row.address_line ?? '',
    city: row.city ?? '',
    postal_code: row.postal_code ?? '',
    province: row.province ?? '',
    email: row.email ?? '',
    phone: row.phone ?? '',
    iban: row.iban ? formatIban(row.iban) : '',
    notes: row.notes ?? '',
    ...termsDefaults(row.payment_terms_days),
  }
}
