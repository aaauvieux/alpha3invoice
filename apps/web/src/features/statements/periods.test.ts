import { describe, expect, it } from 'vitest'
import { parsePreset, resolvePeriod } from './periods'

const TODAY = '2026-11-30'

describe('periodos del estado de cuenta', () => {
  it('este año: 1 de enero hasta hoy (Madrid)', () => {
    const r = resolvePeriod('year', TODAY)
    expect(r).toEqual({ ok: true, period: { preset: 'year', from: '2026-01-01', to: TODAY, label: '2026' } })
  })

  it('últimos 12 meses: desde el 1 del mes hace 11 meses', () => {
    const r = resolvePeriod('last12', TODAY)
    expect(r.ok && r.period.from).toBe('2025-12-01')
    expect(r.ok && r.period.to).toBe(TODAY)
  })

  it('últimos 12 meses cruza el cambio de año correctamente en enero', () => {
    const r = resolvePeriod('last12', '2026-01-15')
    expect(r.ok && r.period.from).toBe('2025-02-01')
  })

  it('año anterior: año completo cerrado', () => {
    const r = resolvePeriod('previous', TODAY)
    expect(r.ok && r.period.from).toBe('2025-01-01')
    expect(r.ok && r.period.to).toBe('2025-12-31')
  })

  it('todo: sin límites', () => {
    const r = resolvePeriod('all', TODAY)
    expect(r.ok && r.period.from).toBeNull()
    expect(r.ok && r.period.to).toBeNull()
  })

  it('personalizado: acepta un rango válido', () => {
    const r = resolvePeriod('custom', TODAY, { from: '2026-02-01', to: '2026-02-28' })
    expect(r.ok && r.period.from).toBe('2026-02-01')
    expect(r.ok && r.period.to).toBe('2026-02-28')
  })

  it('personalizado: rechaza fechas inválidas, ausentes o invertidas', () => {
    expect(resolvePeriod('custom', TODAY, {}).ok).toBe(false)
    expect(resolvePeriod('custom', TODAY, { from: '2026-02-30', to: '2026-03-01' }).ok).toBe(false)
    expect(resolvePeriod('custom', TODAY, { from: '2026-03-01', to: '2026-02-01' }).ok).toBe(false)
  })

  it('parsePreset usa "year" si el valor no es conocido', () => {
    expect(parsePreset('all')).toBe('all')
    expect(parsePreset('otra')).toBe('year')
    expect(parsePreset(undefined)).toBe('year')
  })
})
