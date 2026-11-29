export type FiscalIdKind = 'dni' | 'nie' | 'cif'

export type FiscalIdCheck =
  | { valid: true; kind: FiscalIdKind; normalized: string }
  | { valid: false; reason: string }

const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE'
const CIF_CONTROL_LETTERS = 'JABCDEFGHI'
// Tipos de CIF que siempre llevan letra de control.
const CIF_LETTER_ONLY = new Set(['K', 'P', 'Q', 'R', 'S', 'N', 'W'])
// Tipos de CIF que siempre llevan dígito de control.
const CIF_DIGIT_ONLY = new Set(['A', 'B', 'E', 'H'])
const CIF_ALLOWED_FIRST = 'ABCDEFGHJNPQRSUVW'

export function normalizeFiscalId(value: string): string {
  return value.replace(/[\s-]/g, '').toUpperCase()
}

function checkDniLetter(digits: string, letter: string): boolean {
  return DNI_LETTERS[Number(digits) % 23] === letter
}

function cifControl(digits: string): number {
  let sumEven = 0 // posiciones 2, 4, 6 (índices 1, 3, 5): suma directa
  let sumOdd = 0 // posiciones 1, 3, 5, 7 (índices 0, 2, 4, 6): doble con suma de cifras
  for (let i = 0; i < digits.length; i++) {
    const d = Number(digits[i])
    if (i % 2 === 0) {
      const doubled = d * 2
      sumOdd += Math.floor(doubled / 10) + (doubled % 10)
    } else {
      sumEven += d
    }
  }
  return (10 - ((sumEven + sumOdd) % 10)) % 10
}

export function validateFiscalId(input: string): FiscalIdCheck {
  const value = normalizeFiscalId(input)

  if (value.length === 0) {
    return { valid: false, reason: 'Introduce el NIF, NIE o CIF.' }
  }

  // DNI: 8 dígitos + letra de control.
  if (/^\d{8}[A-Z]$/.test(value)) {
    const digits = value.slice(0, 8)
    const letter = value.slice(8)
    if (checkDniLetter(digits, letter)) {
      return { valid: true, kind: 'dni', normalized: value }
    }
    return { valid: false, reason: 'La letra del DNI no es correcta.' }
  }

  // NIE: X/Y/Z + 7 dígitos + letra. X=0, Y=1, Z=2 antes de calcular la letra.
  if (/^[XYZ]\d{7}[A-Z]$/.test(value)) {
    const prefix = { X: '0', Y: '1', Z: '2' }[value[0] as 'X' | 'Y' | 'Z']
    const digits = prefix + value.slice(1, 8)
    const letter = value.slice(8)
    if (checkDniLetter(digits, letter)) {
      return { valid: true, kind: 'nie', normalized: value }
    }
    return { valid: false, reason: 'La letra del NIE no es correcta.' }
  }

  // CIF: letra de tipo + 7 dígitos + control (dígito o letra según el tipo).
  if (/^[A-Z]\d{7}[0-9A-J]$/.test(value)) {
    const type = value[0]
    if (!CIF_ALLOWED_FIRST.includes(type)) {
      return { valid: false, reason: 'La letra inicial del CIF no es válida.' }
    }
    const digits = value.slice(1, 8)
    const control = value[8]
    const controlDigit = cifControl(digits)
    const expectedLetter = CIF_CONTROL_LETTERS[controlDigit]
    const controlIsDigit = /\d/.test(control)

    if (CIF_LETTER_ONLY.has(type) && controlIsDigit) {
      return { valid: false, reason: 'Este CIF debe terminar en letra de control.' }
    }
    if (CIF_DIGIT_ONLY.has(type) && !controlIsDigit) {
      return { valid: false, reason: 'Este CIF debe terminar en dígito de control.' }
    }

    const ok = controlIsDigit
      ? Number(control) === controlDigit
      : control === expectedLetter
    if (ok) {
      return { valid: true, kind: 'cif', normalized: value }
    }
    return { valid: false, reason: 'El dígito o letra de control del CIF no es correcto.' }
  }

  return { valid: false, reason: 'Formato no reconocido. Usa un NIF, NIE o CIF válido.' }
}

export function isValidFiscalId(input: string): boolean {
  return validateFiscalId(input).valid
}
