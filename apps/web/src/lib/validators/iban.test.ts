import { describe, expect, it } from 'vitest'
import { formatIban, isValidIban, normalizeIban, validateIban } from './iban'

describe('validateIban', () => {
  it.each([
    'ES9121000418450200051332',
    'ES91 2100 0418 4502 0005 1332',
    'es91 2100 0418 4502 0005 1332',
    'GB82 WEST 1234 5698 7654 32',
    'DE89 3704 0044 0532 0130 00',
  ])('acepta %s', (value) => {
    expect(isValidIban(value)).toBe(true)
  })

  it('normaliza a mayúsculas sin espacios', () => {
    expect(validateIban('es91 2100 0418 4502 0005 1332')).toEqual({
      valid: true,
      normalized: 'ES9121000418450200051332',
    })
  })

  it('rechaza dígitos de control incorrectos', () => {
    expect(isValidIban('ES9121000418450200051333')).toBe(false)
    expect(validateIban('ES9121000418450200051333')).toEqual({
      valid: false,
      reason: 'El IBAN no es válido: revisa los dígitos de control.',
    })
  })

  it('rechaza formato incorrecto', () => {
    expect(isValidIban('12345')).toBe(false)
    expect(isValidIban('ES91')).toBe(false)
    expect(isValidIban('1234567890ABCDEF')).toBe(false)
  })

  it('rechaza vacío', () => {
    expect(validateIban('   ')).toEqual({ valid: false, reason: 'Introduce un IBAN.' })
  })
})

describe('normalizeIban / formatIban', () => {
  it('normaliza quitando espacios y pasando a mayúsculas', () => {
    expect(normalizeIban(' es91 2100 ')).toBe('ES912100')
  })

  it('agrupa en bloques de 4', () => {
    expect(formatIban('ES9121000418450200051332')).toBe('ES91 2100 0418 4502 0005 1332')
  })
})
