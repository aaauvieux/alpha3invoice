import { describe, expect, it } from 'vitest'
import { parseDecimal } from './parse-decimal'

function value(input: string): number | null {
  const result = parseDecimal(input)
  return result.ok ? result.value : null
}

describe('parseDecimal: formato español', () => {
  it.each([
    ['1.234,56', 1234.56],
    ['1.234.567,89', 1234567.89],
    ['1234,5', 1234.5],
    ['0,25', 0.25],
    ['12,', 12],
  ])('parsea %s como %d', (input, expected) => {
    expect(value(input)).toBe(expected)
  })
})

describe('parseDecimal: un único punto es decimal', () => {
  it.each([
    ['1234.56', 1234.56],
    ['1.5', 1.5],
    ['0.0001', 0.0001],
    ['10', 10],
    ['12.500', 12.5],
    ['1.234', 1.234],
  ])('parsea %s como %d', (input, expected) => {
    expect(value(input)).toBe(expected)
  })

  it('cuenta los decimales de "1.234" como 3', () => {
    expect(parseDecimal('1.234')).toMatchObject({ ok: true, decimals: 3 })
  })
})

describe('parseDecimal: más de un punto son miles', () => {
  it.each([
    ['1.234.567', 1234567],
    ['12.345.678', 12345678],
    ['1.000.000', 1000000],
  ])('parsea %s como %d', (input, expected) => {
    expect(value(input)).toBe(expected)
  })
})

describe('parseDecimal: espacios y decimales', () => {
  it('ignora espacios', () => {
    expect(value(' 1 234,50 ')).toBe(1234.5)
  })

  it('cuenta los decimales', () => {
    expect(parseDecimal('1,2345')).toMatchObject({ ok: true, decimals: 4 })
    expect(parseDecimal('10')).toMatchObject({ ok: true, decimals: 0 })
  })
})

describe('parseDecimal: rechazos', () => {
  it('distingue vacío', () => {
    expect(parseDecimal('   ')).toEqual({ ok: false, reason: 'empty' })
    expect(parseDecimal(null)).toEqual({ ok: false, reason: 'empty' })
  })

  it.each(['abc', '-5', '1,2,3', '1.23.4', '1.2345.6', '1,5.000', '12..5', '€10', '1.23.456'])(
    'rechaza %s',
    (input) => {
      expect(parseDecimal(input)).toEqual({ ok: false, reason: 'invalid' })
    }
  )
})
