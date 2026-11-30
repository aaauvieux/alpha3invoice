import { describe, expect, it } from 'vitest'
import { computedTotal, cents, fromCents, sumLines, totalMatches } from './totals'

describe('totales en céntimos', () => {
  it('evita errores de coma flotante al sumar', () => {
    const lines = [
      { base: 0.1, vatAmount: 0.02, surchargeAmount: 0 },
      { base: 0.2, vatAmount: 0.04, surchargeAmount: 0 },
    ]
    expect(sumLines(lines)).toEqual({ base: 30, vat: 6, surcharge: 0 })
    expect(fromCents(30)).toBe(0.3)
  })

  it('convierte a céntimos redondeando', () => {
    expect(cents(10.005)).toBe(1001)
    expect(cents(12.34)).toBe(1234)
  })

  it('total calculado = bases + IVA + recargo − retención', () => {
    const lines = [{ base: 100, vatAmount: 21, surchargeAmount: 5.2 }]
    expect(computedTotal(lines, 15)).toBe(111.2)
  })

  it('tolerancia de un céntimo, no de dos', () => {
    const lines = [{ base: 100, vatAmount: 21, surchargeAmount: 0 }]
    expect(totalMatches(121.01, lines, 0)).toBe(true)
    expect(totalMatches(121.02, lines, 0)).toBe(false)
  })
})
