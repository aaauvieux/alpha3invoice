// Parser de números introducidos por el usuario. Reglas:
// 1. Si hay coma: la coma es el separador decimal y los puntos son separadores de miles
//    ("1.234,56" = 1234.56).
// 2. Sin coma y con exactamente un punto: el punto es el separador decimal
//    ("12.500" = 12.5, "1.234" = 1.234).
// 3. Sin coma y con más de un punto: los puntos son separadores de miles
//    ("1.234.567" = 1234567).

export type ParsedDecimal =
  | { ok: true; value: number; decimals: number }
  | { ok: false; reason: 'empty' | 'invalid' }

const INVALID: ParsedDecimal = { ok: false, reason: 'invalid' }

// Grupos de miles válidos: 1 a 3 dígitos seguidos de bloques de exactamente 3.
const THOUSANDS = /^\d{1,3}(\.\d{3})+$/

export function parseDecimal(input: string | null | undefined): ParsedDecimal {
  const raw = (input ?? '').replace(/\s/g, '')
  if (raw === '') return { ok: false, reason: 'empty' }

  let normalized: string

  if (raw.includes(',')) {
    if ((raw.match(/,/g) ?? []).length > 1) return INVALID
    const [intPart, decPart = ''] = raw.split(',')
    if (intPart.includes('.') && !THOUSANDS.test(intPart)) return INVALID
    if (decPart !== '' && !/^\d+$/.test(decPart)) return INVALID
    if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(intPart)) return INVALID
    normalized = intPart.replace(/\./g, '') + (decPart !== '' ? `.${decPart}` : '')
  } else {
    const dots = (raw.match(/\./g) ?? []).length
    if (dots === 0) {
      if (!/^\d+$/.test(raw)) return INVALID
      normalized = raw
    } else if (dots === 1) {
      if (!/^\d+\.\d+$/.test(raw)) return INVALID
      normalized = raw
    } else {
      if (!THOUSANDS.test(raw)) return INVALID
      normalized = raw.replace(/\./g, '')
    }
  }

  const value = Number(normalized)
  if (!Number.isFinite(value)) return INVALID
  const decimals = normalized.includes('.') ? (normalized.split('.')[1] ?? '').length : 0
  return { ok: true, value, decimals }
}
