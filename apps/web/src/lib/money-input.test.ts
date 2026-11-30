import { describe, expect, it } from 'vitest'
import { formatMoneyOnBlur } from './money-input'

describe('formato de importes al salir del campo', () => {
  it('mínimo dos decimales en es-ES', () => {
    expect(formatMoneyOnBlur('12')).toBe('12,00')
    expect(formatMoneyOnBlur('12,5')).toBe('12,50')
    expect(formatMoneyOnBlur('12.5')).toBe('12,50')
  })

  it('no redondea a dos decimales: conserva hasta cuatro (precios)', () => {
    expect(formatMoneyOnBlur('1,2345')).toBe('1,2345')
    expect(formatMoneyOnBlur('1,23456')).toBe('1,2346')
  })

  it('agrupación de miles como en es-ES', () => {
    expect(formatMoneyOnBlur('1234567,8')).toBe('1.234.567,80')
    expect(formatMoneyOnBlur('1.234,567')).toBe('1234,567')
  })

  it('entradas no válidas se devuelven tal cual', () => {
    expect(formatMoneyOnBlur('abc')).toBe('abc')
    expect(formatMoneyOnBlur('')).toBe('')
  })

  it('cobros: exactamente dos decimales', () => {
    expect(formatMoneyOnBlur('21', { min: 2, max: 2 })).toBe('21,00')
    expect(formatMoneyOnBlur('21,555', { min: 2, max: 2 })).toBe('21,56')
  })
})
