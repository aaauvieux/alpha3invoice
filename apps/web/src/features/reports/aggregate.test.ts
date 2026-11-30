import { describe, expect, it } from 'vitest'
import { changeOf } from './money'
import {
  averageTicket,
  byCustomer,
  byMethod,
  byProduct,
  collectedByMonth,
  collectionStats,
  groupSales,
  irpfByCustomer,
  monthSeries,
  slowestCustomers,
  splitByType,
  sumSales,
  tableGranularity,
  vatBook,
  vatSummary,
  type CollectionFact,
  type PaymentFact,
  type ProductFact,
  type SaleFact,
  type VatFact,
} from './aggregate'

const sale = (partial: Partial<SaleFact> & Pick<SaleFact, 'documentId' | 'total'>): SaleFact => ({
  docType: 'invoice',
  invoiceType: 'F1',
  fullNumber: 'F2026-0001',
  issueDate: '2026-03-10',
  operationDate: null,
  customerId: 'c1',
  customerName: 'Acme',
  customerNif: 'B12345678',
  taxBase: 0,
  vatTotal: 0,
  surchargeTotal: 0,
  irpfAmount: 0,
  isLegacy: false,
  ...partial,
})

const vat = (partial: Partial<VatFact> & Pick<VatFact, 'documentId' | 'vatRate' | 'base' | 'vatAmount'>): VatFact => ({
  docType: 'invoice',
  invoiceType: 'F1',
  fullNumber: 'F2026-0001',
  issueDate: '2026-03-10',
  customerName: 'Acme',
  customerNif: 'B12345678',
  surchargeRate: 0,
  surchargeAmount: 0,
  rateEstimated: false,
  isLegacy: false,
  ...partial,
})

const facts: SaleFact[] = [
  sale({ documentId: 'a', total: 121, taxBase: 100, vatTotal: 21, issueDate: '2026-01-15' }),
  sale({ documentId: 'b', total: 242, taxBase: 200, vatTotal: 42, issueDate: '2026-02-03', customerId: 'c2', customerName: 'Beta' }),
  // Factura simplificada sin cliente
  sale({ documentId: 'c', total: 60.5, taxBase: 50, vatTotal: 10.5, issueDate: '2026-02-20', invoiceType: 'F2', customerId: null, customerName: null, customerNif: null }),
  // Rectificativa de la factura a: importes negativos desde la vista
  sale({ documentId: 'd', docType: 'credit_note', invoiceType: 'R1', total: -121, taxBase: -100, vatTotal: -21, issueDate: '2026-02-25' }),
]

describe('ventas: totales y netting de rectificativas', () => {
  it('suma neta, cuenta facturas y rectificativas por separado', () => {
    const totals = sumSales(facts)
    expect(totals).toMatchObject({ invoices: 3, rectifications: 1, base: 250, vat: 52.5, total: 302.5 })
  })

  it('ticket medio sobre facturas, sin contar rectificativas', () => {
    expect(averageTicket(facts)).toBe(141.17)
  })

  it('agrupa por mes y por trimestre en orden cronológico', () => {
    const byMonth = groupSales(facts, 'month')
    expect(byMonth.map((r) => r.key)).toEqual(['2026-01', '2026-02'])
    expect(byMonth[1]).toMatchObject({ invoices: 2, rectifications: 1, total: 181.5 })
    const byQuarter = groupSales(facts, 'quarter')
    expect(byQuarter.map((r) => r.key)).toEqual(['2026-T1'])
  })

  it('serie mensual rellena meses sin ventas con 0', () => {
    expect(monthSeries(facts, ['2026-01', '2026-02', '2026-03'])).toEqual([
      { month: '2026-01', total: 121 },
      { month: '2026-02', total: 181.5 },
      { month: '2026-03', total: 0 },
    ])
  })

  it('separa completas, simplificadas y rectificativas', () => {
    const split = splitByType(facts)
    expect(split.completas.total).toBe(363)
    expect(split.simplificadas.total).toBe(60.5)
    expect(split.rectificativas.total).toBe(-121)
  })
})

describe('clientes', () => {
  it('ranking neto con porcentaje y cliente final agrupado', () => {
    const ranking = byCustomer(facts)
    expect(ranking.map((r) => r.name)).toEqual(['Beta', 'Cliente final', 'Acme'])
    const acme = ranking.find((r) => r.name === 'Acme')!
    expect(acme).toMatchObject({ count: 2, total: 0 })
    expect(acme.share).toBe(0)
    const beta = ranking[0]
    expect(beta.total).toBe(242)
    expect(beta.share).toBeCloseTo(242 / 302.5, 6)
  })
})

describe('productos', () => {
  it('agrupa por producto con cantidad y base de línea', () => {
    const lines: ProductFact[] = [
      { lineId: '1', documentId: 'a', docType: 'invoice', issueDate: '2026-01-01', productId: 'p1', productName: 'Hora', quantity: 2, lineBase: 100, isLegacy: false },
      { lineId: '2', documentId: 'b', docType: 'invoice', issueDate: '2026-01-02', productId: 'p1', productName: 'Hora', quantity: 1.5, lineBase: 75, isLegacy: false },
      { lineId: '3', documentId: 'b', docType: 'invoice', issueDate: '2026-01-02', productId: null, productName: null, quantity: 1, lineBase: 10, isLegacy: false },
    ]
    expect(byProduct(lines)).toEqual([
      { key: 'p1', name: 'Hora', quantity: 3.5, base: 175 },
      { key: 'name:', name: 'Sin nombre', quantity: 1, base: 10 },
    ])
  })
})

describe('IVA repercutido', () => {
  const rows: VatFact[] = [
    vat({ documentId: 'a', vatRate: 21, base: 100, vatAmount: 21 }),
    vat({ documentId: 'b', vatRate: 10, base: 200, vatAmount: 20 }),
    vat({ documentId: 'c', vatRate: 21, base: 50, vatAmount: 10.5, surchargeRate: 5.2, surchargeAmount: 2.6 }),
    vat({ documentId: 'd', vatRate: 21, base: 30, vatAmount: 6.3, rateEstimated: true }),
    vat({ documentId: 'e', docType: 'credit_note', invoiceType: 'R1', vatRate: 21, base: -100, vatAmount: -21 }),
  ]

  it('agrupa por tipo y recargo, separa estimados y netea rectificativas', () => {
    const summary = vatSummary(rows)
    expect(summary.rows.map((r) => [r.vatRate, r.surchargeRate, r.estimated, r.base])).toEqual([
      [21, 5.2, false, 50],
      [21, 0, false, 0],
      [21, 0, true, 30],
      [10, 0, false, 200],
    ])
    expect(summary.totals).toEqual({ base: 280, vat: 36.8, surcharge: 2.6 })
  })
})

describe('libro registro', () => {
  it('una fila por documento y tipo; IRPF sólo en la primera fila del documento', () => {
    const v: VatFact[] = [
      vat({ documentId: 'x', vatRate: 21, base: 100, vatAmount: 21, fullNumber: 'F2026-0002' }),
      vat({ documentId: 'x', vatRate: 10, base: 50, vatAmount: 5, fullNumber: 'F2026-0002' }),
    ]
    const s: SaleFact[] = [sale({ documentId: 'x', total: 166, irpfAmount: 15, operationDate: '2026-03-01', fullNumber: 'F2026-0002' })]
    const book = vatBook(v, s)
    expect(book).toHaveLength(2)
    // Primero el tipo más alto: lleva la retención.
    expect(book[0]).toMatchObject({ vatRate: 21, irpf: 15, total: 106, operationDate: '2026-03-01', type: 'F1' })
    expect(book[1]).toMatchObject({ vatRate: 10, irpf: 0, total: 55 })
    // La suma de totales de fila = total del documento.
    expect(book.reduce((sum, r) => sum + r.total, 0)).toBeCloseTo(161, 2)
  })

  it('rectificativas con tipo R y fecha de operación por defecto', () => {
    const v: VatFact[] = [vat({ documentId: 'r', docType: 'credit_note', invoiceType: null, vatRate: 21, base: -100, vatAmount: -21, issueDate: '2026-04-01' })]
    const [row] = vatBook(v, [])
    expect(row).toMatchObject({ type: 'R', base: -100, total: -121, operationDate: '2026-04-01' })
  })
})

describe('IRPF retenido por clientes', () => {
  it('suma por cliente y netea rectificativas', () => {
    const s = [
      sale({ documentId: 'a', total: 100, irpfAmount: 15 }),
      sale({ documentId: 'b', total: 50, irpfAmount: 7.5, customerId: 'c2', customerName: 'Beta' }),
      sale({ documentId: 'r', docType: 'credit_note', total: -100, irpfAmount: -15 }),
      sale({ documentId: 'z', total: 10, irpfAmount: 0, customerId: 'c3', customerName: 'Sin retención' }),
    ]
    const rows = irpfByCustomer(s)
    expect(rows).toEqual([
      expect.objectContaining({ name: 'Beta', irpf: 7.5 }),
      expect.objectContaining({ name: 'Acme', irpf: 0, count: 2 }),
    ])
    expect(rows.reduce((sum, r) => sum + r.irpf, 0)).toBe(7.5)
  })
})

const collection = (partial: Partial<CollectionFact> & Pick<CollectionFact, 'allocationId' | 'amount' | 'daysToPay' | 'daysLate'>): CollectionFact => ({
  paymentId: 'p',
  paymentDate: '2026-03-01',
  method: 'transfer',
  customerId: 'c1',
  isLegacy: false,
  ...partial,
})

describe('cobros: días ponderados y % en plazo', () => {
  const cobros: CollectionFact[] = [
    collection({ allocationId: 'a1', amount: 100, daysToPay: 10, daysLate: 0 }),
    collection({ allocationId: 'a2', amount: 300, daysToPay: 50, daysLate: 20, customerId: 'c2' }),
    collection({ allocationId: 'a3', amount: 100, daysToPay: 0, daysLate: -5 }),
  ]

  it('días medios ponderados por importe, % en plazo y retraso medio de los tardíos', () => {
    const stats = collectionStats(cobros)
    expect(stats.collected).toBe(500)
    // (10*100 + 50*300 + 0*100) / 500 = 32
    expect(stats.weightedDaysToPay).toBe(32)
    // En plazo: 100 (0 días de retraso) + 100 (anticipado) = 200 de 500
    expect(stats.onTimeShare).toBeCloseTo(0.4, 6)
    // Sólo tardíos: 20 días sobre 300 €
    expect(stats.averageLateDays).toBe(20)
  })

  it('sin cobros todo a cero', () => {
    expect(collectionStats([])).toEqual({ collected: 0, count: 0, weightedDaysToPay: 0, onTimeShare: 0, averageLateDays: 0 })
  })

  it('clientes más lentos ordenados por días ponderados', () => {
    const names = new Map([['c1', 'Acme'], ['c2', 'Beta']])
    const slow = slowestCustomers(cobros, names)
    expect(slow[0]).toMatchObject({ name: 'Beta', weightedDaysToPay: 50 })
    expect(slow[1]).toMatchObject({ name: 'Acme', count: 2, collected: 200 })
  })

  it('cobros por medio de pago, con cobros sin aplicar incluidos', () => {
    const payments: PaymentFact[] = [
      { paymentId: 'p1', paymentDate: '2026-03-01', method: 'transfer', amount: 300, customerId: 'c1' },
      { paymentId: 'p2', paymentDate: '2026-03-05', method: 'cash', amount: 50, customerId: 'c1' },
      { paymentId: 'p3', paymentDate: '2026-04-05', method: 'transfer', amount: 100, customerId: null },
    ]
    const methods = byMethod(payments)
    expect(methods[0]).toMatchObject({ method: 'transfer', count: 2, amount: 400 })
    expect(methods[0].share).toBeCloseTo(400 / 450, 6)
    expect(collectedByMonth(payments, ['2026-03', '2026-04'])).toEqual([
      { month: '2026-03', total: 350 },
      { month: '2026-04', total: 100 },
    ])
  })
})

describe('variación interanual', () => {
  it('porcentaje frente al año anterior y null sin base', () => {
    expect(changeOf(125, 100)).toBeCloseTo(0.25, 6)
    expect(changeOf(50, 100)).toBeCloseTo(-0.5, 6)
    expect(changeOf(10, 0)).toBeNull()
    expect(changeOf(-10, -20)).toBeCloseTo(0.5, 6)
  })
})

describe('granularidad de tablas', () => {
  it('mes para periodos de hasta tres meses, trimestre para más', () => {
    expect(tableGranularity(1)).toBe('month')
    expect(tableGranularity(3)).toBe('month')
    expect(tableGranularity(12)).toBe('quarter')
  })
})
