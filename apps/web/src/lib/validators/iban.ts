// Validación de IBAN según ISO 13616 (comprobación mod-97).

export type IbanCheck = { valid: true; normalized: string } | { valid: false; reason: string }

export function normalizeIban(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase()
}

// Agrupa en bloques de 4 caracteres para mostrar: "ES91 2100 0418 4502 0005 1332".
export function formatIban(value: string): string {
  return normalizeIban(value).replace(/(.{4})(?=.)/g, '$1 ')
}

function mod97(numeric: string): number {
  let remainder = 0
  for (const ch of numeric) {
    remainder = (remainder * 10 + Number(ch)) % 97
  }
  return remainder
}

export function validateIban(input: string): IbanCheck {
  const normalized = normalizeIban(input)

  if (normalized.length === 0) {
    return { valid: false, reason: 'Introduce un IBAN.' }
  }
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(normalized)) {
    return { valid: false, reason: 'El formato del IBAN no es válido.' }
  }

  // Mover los 4 primeros caracteres al final y sustituir letras por 10..35.
  const rearranged = normalized.slice(4) + normalized.slice(0, 4)
  const numeric = Array.from(rearranged)
    .map((ch) => (/[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch))
    .join('')

  if (mod97(numeric) !== 1) {
    return { valid: false, reason: 'El IBAN no es válido: revisa los dígitos de control.' }
  }

  return { valid: true, normalized }
}

export function isValidIban(input: string): boolean {
  return validateIban(input).valid
}
