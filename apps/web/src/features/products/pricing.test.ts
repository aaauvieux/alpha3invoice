import { describe, expect, it } from 'vitest'
import { previewPrices, round2 } from './pricing'

describe('round2', () => {
  it.each([
    [1.005, 1.01],
    [1.004, 1],
    [2.5, 2.5],
    [-1.005, -1.01],
    [0, 0],
  ])('redondea %d a %d', (input, expected) => {
    expect(round2(input)).toBe(expected)
  })
})

describe('previewPrices', () => {
  it('aplica descuento y después IVA', () => {
    expect(previewPrices({ unitPrice: 100, discountPct: 10, vatRate: 21 })).toEqual({
      netPrice: 90,
      grossPrice: 108.9,
      grossWithoutDiscount: 121,
    })
  })

  it('sin descuento, el neto es el precio base', () => {
    const preview = previewPrices({ unitPrice: 19.99, discountPct: 0, vatRate: 21 })
    expect(preview.netPrice).toBe(19.99)
    expect(preview.grossPrice).toBe(24.19)
  })

  it('redondea sólo al final: 19,9999 con 21 % da 24,20', () => {
    expect(previewPrices({ unitPrice: 19.9999, discountPct: 0, vatRate: 21 }).grossPrice).toBe(24.2)
  })

  it('IVA 0 deja el bruto igual al neto', () => {
    const preview = previewPrices({ unitPrice: 50, discountPct: 20, vatRate: 0 })
    expect(preview.grossPrice).toBe(40)
    expect(preview.netPrice).toBe(40)
  })

  it('descuento 100 % da precio 0', () => {
    expect(previewPrices({ unitPrice: 75, discountPct: 100, vatRate: 21 }).grossPrice).toBe(0)
  })
})
