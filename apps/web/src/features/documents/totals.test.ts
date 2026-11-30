import { describe, expect, it } from 'vitest'
import { computeTotals, sameTotals, type LineInput } from './totals'

const line = (over: Partial<LineInput> = {}): LineInput => ({
  quantity: 1,
  unit_price: 0,
  discount_pct: 0,
  vat_rate: 21,
  surcharge_rate: 0,
  ...over,
})

describe('computeTotals: ejemplo de la especificación', () => {
  it('2×100 @21 % + 1×50 @10 %, IRPF 15 % -> 250,00 / 47,00 / 37,50 / 259,50', () => {
    const totals = computeTotals({
      lines: [line({ quantity: 2, unit_price: 100, vat_rate: 21 }), line({ quantity: 1, unit_price: 50, vat_rate: 10 })],
      headerDiscountPct: 0,
      irpfRate: 15,
    })
    expect(totals.taxBase).toBe(250)
    expect(totals.vatTotal).toBe(47)
    expect(totals.irpfAmount).toBe(37.5)
    expect(totals.total).toBe(259.5)
    expect(totals.breakdown).toEqual([
      { vat_rate: 21, surcharge_rate: 0, base: 200, vat: 42, surcharge: 0 },
      { vat_rate: 10, surcharge_rate: 0, base: 50, vat: 5, surcharge: 0 },
    ])
  })
})

describe('computeTotals: descuentos', () => {
  it('descuento de línea antes de agrupar', () => {
    const totals = computeTotals({
      lines: [line({ quantity: 1, unit_price: 100, discount_pct: 10 })],
      headerDiscountPct: 0,
      irpfRate: 0,
    })
    expect(totals.lineBases).toEqual([90])
    expect(totals.vatTotal).toBe(18.9)
  })

  it('descuento de cabecera sobre la base agrupada', () => {
    const totals = computeTotals({
      lines: [line({ quantity: 1, unit_price: 200, vat_rate: 21 })],
      headerDiscountPct: 50,
      irpfRate: 0,
    })
    expect(totals.taxBase).toBe(100)
    expect(totals.vatTotal).toBe(21)
    expect(totals.total).toBe(121)
  })
})

describe('computeTotals: recargo de equivalencia', () => {
  it('suma el recargo por separado del IVA', () => {
    const totals = computeTotals({
      lines: [line({ quantity: 1, unit_price: 100, vat_rate: 21, surcharge_rate: 5.2 })],
      headerDiscountPct: 0,
      irpfRate: 0,
    })
    expect(totals.vatTotal).toBe(21)
    expect(totals.surchargeTotal).toBe(5.2)
    expect(totals.total).toBe(126.2)
  })

  it('agrupa líneas con mismo IVA pero distinto recargo en filas separadas', () => {
    const totals = computeTotals({
      lines: [
        line({ unit_price: 100, vat_rate: 21, surcharge_rate: 0 }),
        line({ unit_price: 100, vat_rate: 21, surcharge_rate: 5.2 }),
      ],
      headerDiscountPct: 0,
      irpfRate: 0,
    })
    expect(totals.breakdown).toHaveLength(2)
    expect(totals.taxBase).toBe(200)
  })
})

describe('computeTotals: IRPF', () => {
  it('se resta del total', () => {
    const totals = computeTotals({
      lines: [line({ unit_price: 100, vat_rate: 0 })],
      headerDiscountPct: 0,
      irpfRate: 15,
    })
    expect(totals.irpfAmount).toBe(15)
    expect(totals.total).toBe(85)
  })
})

describe('computeTotals: redondeo', () => {
  it('redondea medio céntimo hacia fuera de cero: 0,005 -> 0,01', () => {
    const totals = computeTotals({
      lines: [line({ quantity: 1, unit_price: 0.005, vat_rate: 0 })],
      headerDiscountPct: 0,
      irpfRate: 0,
    })
    expect(totals.lineBases).toEqual([0.01])
    expect(totals.taxBase).toBe(0.01)
  })

  it('evita errores de coma flotante: 0,1 + 0,2 = 0,30', () => {
    const totals = computeTotals({
      lines: [line({ unit_price: 0.1, vat_rate: 0 }), line({ unit_price: 0.2, vat_rate: 0 })],
      headerDiscountPct: 0,
      irpfRate: 0,
    })
    expect(totals.taxBase).toBe(0.3)
  })

  it('cantidades con tres decimales: 1,235 × 10 = 12,35', () => {
    const totals = computeTotals({
      lines: [line({ quantity: 1.235, unit_price: 10, vat_rate: 0 })],
      headerDiscountPct: 0,
      irpfRate: 0,
    })
    expect(totals.taxBase).toBe(12.35)
  })

  it('IVA sobre base de 0,50 @21 % = 0,11 (0,105 redondea hacia fuera)', () => {
    const totals = computeTotals({
      lines: [line({ unit_price: 0.5, vat_rate: 21 })],
      headerDiscountPct: 0,
      irpfRate: 0,
    })
    expect(totals.vatTotal).toBe(0.11)
  })
})

describe('computeTotals: vacío', () => {
  it('sin líneas todo es cero', () => {
    expect(computeTotals({ lines: [], headerDiscountPct: 0, irpfRate: 15 })).toMatchObject({
      taxBase: 0,
      total: 0,
      breakdown: [],
    })
  })
})

describe('sameTotals', () => {
  it('compara en céntimos', () => {
    const a = { total: 259.5, taxBase: 250, vatTotal: 47, irpfAmount: 37.5 }
    expect(sameTotals(a, { ...a })).toBe(true)
    expect(sameTotals(a, { ...a, total: 259.51 })).toBe(false)
  })
})
