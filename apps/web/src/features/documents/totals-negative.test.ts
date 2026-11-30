import { describe, expect, it } from 'vitest'
import { computeTotals, type LineInput } from './totals'

const line = (over: Partial<LineInput>): LineInput => ({
  quantity: 1,
  unit_price: 100,
  discount_pct: 0,
  vat_rate: 21,
  surcharge_rate: 0,
  ...over,
})

describe('totales con líneas negativas (rectificativas)', () => {
  it('una rectificativa completa resta exactamente la factura original', () => {
    const original = computeTotals({ lines: [line({ quantity: 2, unit_price: 50 })], headerDiscountPct: 0, irpfRate: 0 })
    const credit = computeTotals({
      lines: [line({ quantity: -2, unit_price: 50 })],
      headerDiscountPct: 0,
      irpfRate: 0,
    })
    expect(credit.taxBase).toBe(-original.taxBase)
    expect(credit.vatTotal).toBe(-original.vatTotal)
    expect(credit.total).toBe(-original.total)
  })

  it('redondeo simétrico: medio céntimo se aleja de cero en ambos signos', () => {
    const plus = computeTotals({ lines: [line({ quantity: 0.5, unit_price: 0.01, vat_rate: 0 })], headerDiscountPct: 0, irpfRate: 0 })
    const minus = computeTotals({ lines: [line({ quantity: -0.5, unit_price: 0.01, vat_rate: 0 })], headerDiscountPct: 0, irpfRate: 0 })
    expect(plus.taxBase).toBe(0.01)
    expect(minus.taxBase).toBe(-0.01)
  })

  it('mezcla de líneas positivas y negativas agrupa por IVA', () => {
    const totals = computeTotals({
      lines: [line({ quantity: 3, unit_price: 100 }), line({ quantity: -1, unit_price: 100 })],
      headerDiscountPct: 0,
      irpfRate: 0,
    })
    expect(totals.taxBase).toBe(200)
    expect(totals.vatTotal).toBe(42)
    expect(totals.breakdown).toHaveLength(1)
  })

  it('el IRPF de una rectificativa es negativo', () => {
    const totals = computeTotals({ lines: [line({ quantity: -1, unit_price: 100, vat_rate: 0 })], headerDiscountPct: 0, irpfRate: 15 })
    expect(totals.irpfAmount).toBe(-15)
    expect(totals.total).toBe(-85)
  })
})
