import { describe, expect, it } from 'vitest'
import { isValidFiscalId, validateFiscalId } from './nif'

describe('validateFiscalId: DNI', () => {
  it.each(['12345678Z', '00000000T', '12345678-z', ' 12345678 Z '])(
    'acepta %s',
    (value) => {
      expect(validateFiscalId(value).valid).toBe(true)
    }
  )

  it('detecta DNI con letra incorrecta', () => {
    expect(validateFiscalId('12345678A')).toEqual({
      valid: false,
      reason: 'La letra del DNI no es correcta.',
    })
  })
})

describe('validateFiscalId: NIE', () => {
  it.each(['X0000000T', 'Y1234567X', 'Z1234567R'])('acepta %s', (value) => {
    expect(validateFiscalId(value).valid).toBe(true)
  })

  it('detecta NIE con letra incorrecta', () => {
    expect(isValidFiscalId('X0000000A')).toBe(false)
  })
})

describe('validateFiscalId: CIF', () => {
  it('acepta CIF con dígito de control (tipo A)', () => {
    expect(validateFiscalId('A58818501')).toMatchObject({ valid: true, kind: 'cif' })
  })

  it('rechaza CIF con dígito de control incorrecto', () => {
    expect(isValidFiscalId('A58818502')).toBe(false)
  })

  it('acepta CIF de tipo N con letra de control', () => {
    expect(isValidFiscalId('N1234567D')).toBe(true)
  })

  it('rechaza CIF de tipo N con dígito de control', () => {
    expect(isValidFiscalId('N12345674')).toBe(false)
  })

  it('rechaza letra inicial no admitida', () => {
    expect(isValidFiscalId('I12345678')).toBe(false)
  })
})

describe('validateFiscalId: formatos inválidos', () => {
  it.each(['', '123', 'X1234567', 'ABCDEFGHI', '1234567890'])(
    'rechaza %j',
    (value) => {
      expect(validateFiscalId(value).valid).toBe(false)
    }
  )
})
