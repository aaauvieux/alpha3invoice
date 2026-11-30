import { describe, expect, it } from 'vitest'
import { confirmedTotals, type SupplierExpenseRow } from './supplier-summary'

function row(partial: Partial<SupplierExpenseRow>): SupplierExpenseRow {
  return {
    id: 'x',
    invoiceNumber: 'F-1',
    issueDate: '2026-03-09',
    categoryName: null,
    base: 100,
    vat: 21,
    total: 121,
    status: 'confirmed',
    paymentStatus: null,
    ...partial,
  }
}

describe('confirmedTotals', () => {
  it('suma solo los gastos confirmados', () => {
    const totals = confirmedTotals([row({}), row({ status: 'pending_review', total: 500, base: 400, vat: 100 })])
    expect(totals).toEqual({ count: 1, base: 100, vat: 21, total: 121 })
  })

  it('suma en céntimos sin errores de coma flotante', () => {
    const totals = confirmedTotals([row({ base: 0.1, vat: 0.02, total: 0.12 }), row({ base: 0.2, vat: 0.04, total: 0.24 })])
    expect(totals).toEqual({ count: 2, base: 0.3, vat: 0.06, total: 0.36 })
  })

  it('sin gastos confirmados todo a cero', () => {
    expect(confirmedTotals([])).toEqual({ count: 0, base: 0, vat: 0, total: 0 })
  })
})
