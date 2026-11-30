import { describe, expect, it } from 'vitest'
import { buildReceiptModel, type ReceiptModelInput } from './receipt-model'

const base: ReceiptModelInput = {
  fullNumber: 'RC2026-0001',
  paymentDate: '2026-03-10',
  amount: 1210.5,
  method: 'transfer',
  reference: ' TRF-889 ',
  status: 'active',
  customerName: 'Acme SL',
  issuerName: 'Comercio Demo SL',
  issuerNif: 'B11111111',
  allocations: [
    { number: 'F2026-0001', amount: 1000 },
    { number: 'F2026-0002', amount: 210.5 },
  ],
  unapplied: 0,
}

describe('modelo del recibo', () => {
  it('título, número, fecha y emisor', () => {
    const model = buildReceiptModel(base)
    expect(model.title).toBe('RECIBO')
    expect(model.number).toBe('RC2026-0001')
    expect(model.date).toBe('10 de marzo de 2026')
    expect(model.issuer).toEqual({ name: 'Comercio Demo SL', nif: 'B11111111' })
  })

  it('"Recibí de" con el cliente, y consumidor final si no hay cliente (F2 sin cliente)', () => {
    expect(buildReceiptModel(base).payerLine).toBe('Recibí de Acme SL')
    expect(buildReceiptModel({ ...base, customerName: null, allocations: [{ number: 'S2026-0001', amount: 121 }] }).payerLine).toBe(
      'Recibí de cliente final (sin identificar)'
    )
  })

  it('importe en cifras y en letra', () => {
    const model = buildReceiptModel(base)
    expect(model.amountWords).toBe('mil doscientos diez euros con cincuenta céntimos')
    expect(model.amountText).toContain('1210,50')
  })

  it('concepto con las facturas pagadas y medio con su etiqueta', () => {
    const model = buildReceiptModel(base)
    expect(model.concept.map((c) => c.label)).toEqual(['Factura F2026-0001', 'Factura F2026-0002'])
    expect(model.method).toBe('Transferencia')
    expect(model.reference).toBe('TRF-889')
  })

  it('saldo a favor sólo si queda importe sin repartir', () => {
    expect(buildReceiptModel(base).unappliedText).toBeNull()
    expect(buildReceiptModel({ ...base, unapplied: 50 }).unappliedText).toContain('Saldo a favor del cliente')
  })

  it('un recibo anulado lleva marca de agua ANULADO', () => {
    expect(buildReceiptModel(base).watermark).toBeNull()
    expect(buildReceiptModel({ ...base, status: 'cancelled' })).toMatchObject({ cancelled: true, watermark: 'ANULADO' })
  })

  it('sin número todavía se indica', () => {
    expect(buildReceiptModel({ ...base, fullNumber: null }).number).toBe('Sin número')
  })
})
