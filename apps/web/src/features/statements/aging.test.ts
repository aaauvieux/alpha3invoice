import { describe, expect, it } from 'vitest'
import { agingByCustomer, agingTotals, overdueOf, sortAging, type AgingRow } from './aging'

const row = (partial: Partial<AgingRow> & Pick<AgingRow, 'documentId' | 'customerId' | 'bucket' | 'balance'>): AgingRow => ({
  customerName: 'Acme',
  fullNumber: 'F2026-0001',
  issueDate: '2026-01-01',
  dueDate: '2026-02-01',
  daysOverdue: 0,
  isLegacy: false,
  ...partial,
})

const rows: AgingRow[] = [
  row({ documentId: 'a1', customerId: 'c1', customerName: 'Acme', bucket: 'current', balance: 100 }),
  row({ documentId: 'a2', customerId: 'c1', customerName: 'Acme', bucket: '90+', balance: 50.25 }),
  row({ documentId: 'b1', customerId: 'c2', customerName: 'Beta', bucket: '1-30', balance: 40 }),
  row({ documentId: 'b2', customerId: 'c2', customerName: 'Beta', bucket: '31-60', balance: 10.1 }),
  // Histórico (migrada): sólo entra si se pide.
  row({ documentId: 'h1', customerId: 'c3', customerName: 'Gamma', bucket: '90+', balance: 999, isLegacy: true }),
  // Sin saldo o tramo desconocido: se ignoran.
  row({ documentId: 'z1', customerId: 'c2', customerName: 'Beta', bucket: '1-30', balance: 0 }),
  row({ documentId: 'z2', customerId: 'c2', customerName: 'Beta', bucket: 'desconocido', balance: 5 }),
]

describe('antigüedad por cliente', () => {
  it('agrega por cliente y tramo sin el histórico', () => {
    const list = agingByCustomer(rows, false)
    expect(list.map((c) => c.customerId).sort()).toEqual(['c1', 'c2'])
    const acme = list.find((c) => c.customerId === 'c1')!
    expect(acme.buckets).toEqual({ current: 100, '1-30': 0, '31-60': 0, '61-90': 0, '90+': 50.25 })
    expect(acme.total).toBe(150.25)
    expect(acme.over90).toBe(50.25)
    expect(acme.count).toBe(2)
    const beta = list.find((c) => c.customerId === 'c2')!
    expect(beta.total).toBe(50.1)
    expect(beta.count).toBe(2)
  })

  it('incluye el histórico cuando se pide', () => {
    const list = agingByCustomer(rows, true)
    const gamma = list.find((c) => c.customerId === 'c3')!
    expect(gamma.over90).toBe(999)
  })
})

describe('totales de antigüedad', () => {
  it('totales por tramo, con y sin histórico', () => {
    const without = agingTotals(rows, false)
    expect(without).toMatchObject({ current: 100, '1-30': 40, '31-60': 10.1, '61-90': 0, '90+': 50.25, total: 200.35, count: 4 })
    const withLegacy = agingTotals(rows, true)
    expect(withLegacy['90+']).toBe(1049.25)
    expect(withLegacy.total).toBe(1199.35)
  })

  it('vencido = todo lo que no está al corriente', () => {
    expect(overdueOf(agingTotals(rows, false))).toBe(100.35)
  })

  it('sin filas, todo a cero', () => {
    expect(agingTotals([], false)).toEqual({ current: 0, '1-30': 0, '31-60': 0, '61-90': 0, '90+': 0, total: 0, count: 0 })
  })
})

describe('orden de la tabla', () => {
  it('por total y por +90, descendente', () => {
    const list = agingByCustomer(rows, false)
    expect(sortAging(list, 'total').map((c) => c.customerId)).toEqual(['c1', 'c2'])
    const byOver90 = sortAging(list, 'over90').map((c) => c.customerId)
    expect(byOver90).toEqual(['c1', 'c2'])
  })

  it('empate de +90 se ordena por nombre', () => {
    const tie = [
      row({ documentId: 'x1', customerId: 'k2', customerName: 'Zeta', bucket: '90+', balance: 10 }),
      row({ documentId: 'x2', customerId: 'k1', customerName: 'Alfa', bucket: '90+', balance: 10 }),
    ]
    expect(sortAging(agingByCustomer(tie, false), 'over90').map((c) => c.customerName)).toEqual(['Alfa', 'Zeta'])
  })
})
