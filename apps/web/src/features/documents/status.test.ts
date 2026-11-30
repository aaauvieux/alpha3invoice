import { describe, expect, it } from 'vitest'
import { invoiceTone } from './status'

describe('invoiceTone', () => {
  it('mapea borrador, rechazada, anulada y aceptada', () => {
    expect(invoiceTone('draft')).toEqual({ label: 'Borrador', tone: 'draft' })
    expect(invoiceTone('rejected')).toEqual({ label: 'Rechazada', tone: 'rejected' })
    expect(invoiceTone('cancelled')).toEqual({ label: 'Anulada', tone: 'cancelled' })
    expect(invoiceTone('accepted')).toEqual({ label: 'Aceptada', tone: 'accepted' })
  })

  it('emitida sin saldo conocido es Emitida', () => {
    expect(invoiceTone('issued')).toEqual({ label: 'Emitida', tone: 'issued' })
    expect(invoiceTone('issued', null)).toEqual({ label: 'Emitida', tone: 'issued' })
  })

  it('emitida con saldo 0 es Cobrada y con saldo positivo es Pendiente', () => {
    expect(invoiceTone('issued', 0)).toEqual({ label: 'Cobrada', tone: 'paid' })
    expect(invoiceTone('issued', 0.004)).toEqual({ label: 'Cobrada', tone: 'paid' })
    expect(invoiceTone('issued', 121)).toEqual({ label: 'Pendiente', tone: 'pending' })
  })

  it('un estado desconocido se muestra tal cual', () => {
    expect(invoiceTone('raro').label).toBe('raro')
  })
})
