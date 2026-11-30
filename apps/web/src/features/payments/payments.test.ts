import { describe, expect, it } from 'vitest'
import { allocateFifo, fifoOrder, unappliedOf, validateAllocations, type OpenInvoice } from './allocation'
import { paymentStatusBadge, receiptStatusBadge, methodLabel } from './status'
import { effectiveTerms, isValidTerms, suggestedDueDate } from './due-date'

const inv = (id: string, pending: number, dueDate: string | null, issueDate: string | null = '2026-01-01'): OpenInvoice => ({
  id,
  pending,
  dueDate,
  issueDate,
})

describe('orden FIFO', () => {
  it('vencimiento más antiguo primero, sin vencimiento al final, luego emisión', () => {
    const order = fifoOrder([
      inv('c', 10, null, '2026-01-01'),
      inv('b', 10, '2026-03-01', '2026-02-01'),
      inv('a', 10, '2026-02-01', '2026-02-10'),
      inv('d', 10, '2026-02-01', '2026-02-05'),
    ])
    expect(order.map((i) => i.id)).toEqual(['d', 'a', 'b', 'c'])
  })
})

describe('reparto FIFO', () => {
  const invoices = [inv('a', 100, '2026-02-01'), inv('b', 50, '2026-03-01'), inv('c', 30, null)]

  it('pago exacto cubre la primera factura completa', () => {
    const { allocations, remainder } = allocateFifo(invoices, 100)
    expect(allocations).toEqual([{ document_id: 'a', amount: 100 }])
    expect(remainder).toBe(0)
  })

  it('pago parcial reparte entre varias y deja la última a medias', () => {
    const { allocations, remainder } = allocateFifo(invoices, 120)
    expect(allocations).toEqual([
      { document_id: 'a', amount: 100 },
      { document_id: 'b', amount: 20 },
    ])
    expect(remainder).toBe(0)
  })

  it('el sobrante no repartido es saldo a favor', () => {
    const { allocations, remainder } = allocateFifo(invoices, 200)
    expect(allocations.reduce((s, a) => s + a.amount, 0)).toBe(180)
    expect(remainder).toBe(20)
  })

  it('sin facturas abiertas todo el importe es saldo a favor', () => {
    expect(allocateFifo([], 75)).toEqual({ allocations: [], remainder: 75 })
  })

  it('no reparte facturas sin pendiente', () => {
    const { allocations } = allocateFifo([inv('x', 0, '2026-01-01'), inv('y', 10, null)], 5)
    expect(allocations).toEqual([{ document_id: 'y', amount: 5 }])
  })

  it('evita errores de coma flotante en céntimos', () => {
    const { allocations, remainder } = allocateFifo([inv('a', 0.1, null), inv('b', 0.2, null)], 0.3)
    expect(allocations).toEqual([
      { document_id: 'a', amount: 0.1 },
      { document_id: 'b', amount: 0.2 },
    ])
    expect(remainder).toBe(0)
  })
})

describe('validación del reparto', () => {
  const invoices = [inv('a', 100, null), inv('b', 50, null)]

  it('un reparto correcto no tiene errores', () => {
    expect(validateAllocations({ amount: 120, allocations: [{ document_id: 'a', amount: 100 }, { document_id: 'b', amount: 20 }], invoices })).toEqual([])
  })

  it('no puede superar el importe del cobro', () => {
    expect(validateAllocations({ amount: 50, allocations: [{ document_id: 'a', amount: 60 }], invoices })[0]).toMatch(/supera el importe/)
  })

  it('no puede superar lo pendiente de una factura', () => {
    expect(validateAllocations({ amount: 500, allocations: [{ document_id: 'b', amount: 60 }], invoices }).some((e) => e.includes('supera lo pendiente'))).toBe(true)
  })

  it('rechaza facturas que no están entre las pendientes y importes no positivos', () => {
    expect(validateAllocations({ amount: 10, allocations: [{ document_id: 'zz', amount: 5 }], invoices })[0]).toMatch(/no está entre las pendientes/)
    expect(validateAllocations({ amount: 10, allocations: [{ document_id: 'a', amount: 0 }], invoices })[0]).toMatch(/mayor que cero/)
    expect(validateAllocations({ amount: 0, allocations: [], invoices })[0]).toMatch(/mayor que cero/)
  })

  it('saldo a favor = importe menos lo repartido', () => {
    expect(unappliedOf(120, [{ document_id: 'a', amount: 100 }])).toBe(20)
    expect(unappliedOf(100, [{ document_id: 'a', amount: 100 }])).toBe(0)
  })
})

describe('estados de cobro y medios', () => {
  it('mapea el estado de cobro de la factura', () => {
    expect(paymentStatusBadge('pending').label).toBe('Pendiente')
    expect(paymentStatusBadge('partial').label).toBe('Parcial')
    expect(paymentStatusBadge('paid').label).toBe('Cobrada')
    expect(paymentStatusBadge('overdue').label).toBe('Vencida')
    expect(paymentStatusBadge(null).label).toBe('Pendiente')
  })

  it('estado del recibo', () => {
    expect(receiptStatusBadge('active').label).toBe('Activo')
    expect(receiptStatusBadge('cancelled').label).toBe('Anulado')
  })

  it('etiquetas de medio de pago', () => {
    expect(methodLabel('transfer')).toBe('Transferencia')
    expect(methodLabel('desconocido')).toBe('desconocido')
  })
})

describe('vencimientos y condiciones de pago', () => {
  it('el cliente manda sobre la empresa; contado (0) es una condición válida', () => {
    expect(effectiveTerms(30, 60)).toBe(30)
    expect(effectiveTerms(0, 60)).toBe(0)
    expect(effectiveTerms(null, 60)).toBe(60)
  })

  it('vencimiento = emisión + condiciones, cruzando fin de mes', () => {
    expect(suggestedDueDate('2026-01-20', 15)).toBe('2026-02-04')
    expect(suggestedDueDate('2026-12-15', 30)).toBe('2027-01-14')
    expect(suggestedDueDate('2026-03-01', 0)).toBe('2026-03-01')
    expect(suggestedDueDate(null, 30)).toBeNull()
  })

  it('valida las condiciones personalizadas (0–365 días enteros)', () => {
    expect(isValidTerms(0)).toBe(true)
    expect(isValidTerms(365)).toBe(true)
    expect(isValidTerms(366)).toBe(false)
    expect(isValidTerms(10.5)).toBe(false)
    expect(isValidTerms(-1)).toBe(false)
  })
})
