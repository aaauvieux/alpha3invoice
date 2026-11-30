import { describe, expect, it } from 'vitest'
import { buildBook, expensesByCategory, monthlyExpenses, topSuppliers, type ExpenseFact } from './expense-aggregate'

function fact(partial: Partial<ExpenseFact> & { id: string }): ExpenseFact {
  return {
    issueDate: '2026-03-09',
    supplierId: 's',
    supplierName: 'Proveedor',
    supplierNif: 'A58818501',
    invoiceNumber: 'F-1',
    categoryName: 'Material',
    total: 121,
    vat: 21,
    deductible: true,
    rates: [{ vatRate: 21, base: 100, vat: 21 }],
    ...partial,
  }
}

const facts: ExpenseFact[] = [
  fact({ id: '1', categoryName: 'Material', total: 121, supplierName: 'A', issueDate: '2026-01-10' }),
  fact({ id: '2', categoryName: 'Material', total: 60.5, supplierName: 'B', issueDate: '2026-02-03', rates: [{ vatRate: 10, base: 50, vat: 5 }], vat: 5 }),
  fact({ id: '3', categoryName: null, total: 30, supplierName: null, issueDate: '2026-02-20', rates: [{ vatRate: 0, base: 30, vat: 0 }], vat: 0 }),
]

describe('expensesByCategory', () => {
  it('suma por categoría, de mayor a menor, y agrupa sin categoría', () => {
    expect(expensesByCategory(facts)).toEqual([
      { name: 'Material', total: 181.5, count: 2 },
      { name: 'Sin categoría', total: 30, count: 1 },
    ])
  })
})

describe('topSuppliers', () => {
  it('limita el ranking y agrupa el resto en Otros', () => {
    expect(topSuppliers(facts, 2)).toEqual([
      { name: 'A', total: 121, count: 1 },
      { name: 'B', total: 60.5, count: 1 },
      { name: 'Otros', total: 30, count: 1 },
    ])
  })

  it('sin exceso de proveedores no agrupa nada', () => {
    expect(topSuppliers(facts, 5).map((r) => r.name)).toEqual(['A', 'B', 'Sin proveedor'])
  })
})

describe('monthlyExpenses', () => {
  it('rellena con cero los meses sin gastos', () => {
    expect(monthlyExpenses(facts, ['2026-01', '2026-02', '2026-03'])).toEqual([
      { month: '2026-01', total: 121 },
      { month: '2026-02', total: 90.5 },
      { month: '2026-03', total: 0 },
    ])
  })
})

describe('buildBook', () => {
  it('columnas de base por tipo presentes en el periodo y totales', () => {
    const book = buildBook(facts)
    expect(book.rates).toEqual([0, 10, 21])
    expect(book.rows.map((r) => r.id)).toEqual(['1', '2', '3'])
    expect(book.rows[0].baseByRate).toEqual({ '0': 0, '10': 0, '21': 100 })
    expect(book.totals.baseByRate).toEqual({ '0': 30, '10': 50, '21': 100 })
    expect(book.totals.vat).toBe(26)
    expect(book.totals.total).toBe(211.5)
  })
})
