import { describe, expect, it } from 'vitest'
import { addDaysYmd, defaultValidUntil, isExpired } from './validity'
import { creditNoteBadge, deliveryBadge, deliveryMatchesTab, quoteBadge, quoteMatchesTab } from './lifecycle'

describe('validez de presupuestos (aritmética de fechas solo día)', () => {
  it('suma 30 días cruzando fin de mes y de año', () => {
    expect(addDaysYmd('2026-01-15', 30)).toBe('2026-02-14')
    expect(defaultValidUntil('2026-12-05')).toBe('2027-01-04')
    expect(addDaysYmd('2028-02-28', 1)).toBe('2028-02-29')
  })

  it('rechaza texto que no es fecha', () => {
    expect(addDaysYmd('no-es-fecha', 1)).toBeNull()
  })

  it('caducado sólo si la validez es anterior a hoy', () => {
    expect(isExpired('2026-11-29', '2026-11-30')).toBe(true)
    expect(isExpired('2026-11-30', '2026-11-30')).toBe(false)
    expect(isExpired(null, '2026-11-30')).toBe(false)
  })
})

describe('estados visibles', () => {
  it('presupuesto emitido y vencido es Caducado; dentro de plazo, Pendiente', () => {
    expect(quoteBadge({ status: 'issued', validUntil: '2026-11-01', todayYmd: '2026-11-30' }).label).toBe('Caducado')
    expect(quoteBadge({ status: 'issued', validUntil: '2026-12-30', todayYmd: '2026-11-30' }).label).toBe('Pendiente')
  })

  it('aceptado y rechazado no caducan', () => {
    expect(quoteBadge({ status: 'accepted', validUntil: '2026-01-01', todayYmd: '2026-11-30' }).label).toBe('Aceptado')
    expect(quoteBadge({ status: 'rejected', validUntil: '2026-01-01', todayYmd: '2026-11-30' }).label).toBe('Rechazado')
  })

  it('albarán: facturado si tiene vínculo, pendiente si no', () => {
    expect(deliveryBadge({ status: 'issued', invoiced: true }).label).toBe('Facturado')
    expect(deliveryBadge({ status: 'issued', invoiced: false }).label).toBe('Pendiente de facturar')
    expect(deliveryBadge({ status: 'draft', invoiced: false }).label).toBe('Borrador')
  })

  it('rectificativa emitida', () => {
    expect(creditNoteBadge('issued').label).toBe('Rectificativa')
  })

  it('pestañas de presupuestos y albaranes', () => {
    expect(quoteMatchesTab('pending', { status: 'issued' })).toBe(true)
    expect(quoteMatchesTab('accepted', { status: 'issued' })).toBe(false)
    expect(deliveryMatchesTab('pending', { status: 'issued', invoiced: false })).toBe(true)
    expect(deliveryMatchesTab('pending', { status: 'draft', invoiced: false })).toBe(false)
    expect(deliveryMatchesTab('invoiced', { status: 'issued', invoiced: true })).toBe(true)
  })
})
