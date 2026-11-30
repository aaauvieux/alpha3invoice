import { describe, expect, it } from 'vitest'
import { autoAllocate, checkAllocations, sortOldestFirst, type OpenExpense } from './allocation'

const open: OpenExpense[] = [
  { id: 'b', pending: 200, dueDate: '2026-05-10', issueDate: '2026-04-10', invoiceNumber: 'F-2' },
  { id: 'a', pending: 100, dueDate: '2026-04-01', issueDate: '2026-03-01', invoiceNumber: 'F-1' },
  { id: 'c', pending: 50, dueDate: null, issueDate: '2026-02-01', invoiceNumber: 'F-3' },
]

describe('sortOldestFirst', () => {
  it('ordena por vencimiento, sin vencimiento al final', () => {
    expect(sortOldestFirst(open).map((e) => e.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('autoAllocate', () => {
  it('reparte empezando por el más antiguo y parte el último', () => {
    expect(autoAllocate(250, open)).toEqual([
      { expenseId: 'a', amount: 100 },
      { expenseId: 'b', amount: 150 },
    ])
  })

  it('un pago mayor que la deuda cubre todo y el resto queda a cuenta', () => {
    const result = autoAllocate(1000, open)
    expect(result.reduce((sum, a) => sum + a.amount, 0)).toBe(350)
    expect(checkAllocations(1000, result, open)).toEqual({ ok: true, allocated: 350, unallocated: 650 })
  })

  it('importe cero o negativo no reparte nada', () => {
    expect(autoAllocate(0, open)).toEqual([])
  })

  it('no suma céntimos de más por coma flotante', () => {
    const result = autoAllocate(0.3, [{ id: 'x', pending: 0.1, dueDate: null, issueDate: null, invoiceNumber: null }, { id: 'y', pending: 0.2, dueDate: null, issueDate: null, invoiceNumber: null }])
    expect(result).toEqual([
      { expenseId: 'x', amount: 0.1 },
      { expenseId: 'y', amount: 0.2 },
    ])
  })
})

describe('checkAllocations', () => {
  it('acepta un reparto válido e informa de lo que queda a cuenta', () => {
    expect(checkAllocations(150, [{ expenseId: 'a', amount: 100 }], open)).toEqual({ ok: true, allocated: 100, unallocated: 50 })
  })

  it('rechaza más de lo pendiente de un gasto', () => {
    const result = checkAllocations(500, [{ expenseId: 'a', amount: 120 }], open)
    expect(result.ok).toBe(false)
  })

  it('rechaza repartir más que el importe del pago', () => {
    const result = checkAllocations(50, [{ expenseId: 'b', amount: 80 }], open)
    expect(result).toMatchObject({ ok: false })
  })

  it('rechaza gastos que no están abiertos y repetidos', () => {
    expect(checkAllocations(100, [{ expenseId: 'zzz', amount: 10 }], open).ok).toBe(false)
    expect(checkAllocations(100, [{ expenseId: 'a', amount: 10 }, { expenseId: 'a', amount: 10 }], open).ok).toBe(false)
  })

  it('rechaza importes no positivos', () => {
    expect(checkAllocations(0, [], open).ok).toBe(false)
    expect(checkAllocations(10, [{ expenseId: 'a', amount: 0 }], open).ok).toBe(false)
  })
})
