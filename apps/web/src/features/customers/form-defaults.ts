import { formatIban } from '../../lib/validators/iban'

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
  notes: string | null
}

export function toFormDefaults(row: CustomerRowLike): Record<string, string> {
  const isSpain = row.country_code === 'ES'
  return {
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
