import { describe, expect, it } from 'vitest'
import { ivaFilters, parseReportFilters } from './filters'
import { currentQuarter, monthsBetween, previousYearRange, resolveRange } from './range'
import { sumMoney, toCents, ratio } from './money'

const TODAY = '2026-11-30'

describe('rangos de informes', () => {
  it('año completo y trimestres con último día correcto', () => {
    const year = resolveRange({ year: 2026, periodo: 'year' })
    expect(year.ok && year.range).toMatchObject({ from: '2026-01-01', to: '2026-12-31', months: expect.any(Array) })
    const q1 = resolveRange({ year: 2026, periodo: 'q1' })
    expect(q1.ok && q1.range.to).toBe('2026-03-31')
    const q4 = resolveRange({ year: 2026, periodo: 'q4' })
    expect(q4.ok && q4.range.from).toBe('2026-10-01')
    expect(q4.ok && q4.range.months).toEqual(['2026-10', '2026-11', '2026-12'])
  })

  it('febrero de año bisiesto y no bisiesto', () => {
    const leap = resolveRange({ year: 2028, periodo: 'month', mes: 2 })
    expect(leap.ok && leap.range.to).toBe('2028-02-29')
    const plain = resolveRange({ year: 2026, periodo: 'month', mes: 2 })
    expect(plain.ok && plain.range.to).toBe('2026-02-28')
  })

  it('mes requiere un número de 1 a 12', () => {
    expect(resolveRange({ year: 2026, periodo: 'month', mes: null }).ok).toBe(false)
    expect(resolveRange({ year: 2026, periodo: 'month', mes: 13 }).ok).toBe(false)
  })

  it('personalizado valida fechas y orden', () => {
    expect(resolveRange({ year: 2026, periodo: 'custom', desde: '2026-02-01', hasta: '2026-02-30' }).ok).toBe(false)
    expect(resolveRange({ year: 2026, periodo: 'custom', desde: '2026-03-01', hasta: '2026-02-01' }).ok).toBe(false)
    const ok = resolveRange({ year: 2026, periodo: 'custom', desde: '2026-02-15', hasta: '2026-04-02' })
    expect(ok.ok && ok.range.months).toEqual(['2026-02', '2026-03', '2026-04'])
  })

  it('año anterior conserva el periodo; 29 de febrero se ajusta al 28', () => {
    const r = resolveRange({ year: 2028, periodo: 'custom', desde: '2028-02-01', hasta: '2028-02-29' })
    if (!r.ok) throw new Error('rango inválido')
    const prev = previousYearRange(r.range)
    expect(prev.from).toBe('2027-02-01')
    expect(prev.to).toBe('2027-02-28')
    expect(prev.months).toEqual(['2027-02'])
  })

  it('trimestre actual en Madrid y meses entre fechas', () => {
    expect(currentQuarter(TODAY)).toBe(4)
    expect(currentQuarter('2026-01-01')).toBe(1)
    expect(monthsBetween('2025-12-01', '2026-02-10')).toEqual(['2025-12', '2026-01', '2026-02'])
  })
})

describe('filtros de la URL', () => {
  it('valores por defecto: año actual, año completo, históricas según informe', () => {
    const f = parseReportFilters({}, { todayYmd: TODAY, legacyByDefault: true })
    expect(f).toMatchObject({ year: 2026, periodo: 'year', includeLegacy: true, compare: false, error: null })
    const cobros = parseReportFilters({}, { todayYmd: TODAY, legacyByDefault: false })
    expect(cobros.includeLegacy).toBe(false)
  })

  it('"historicas" y "comparar" explícitos y cálculo del periodo anterior', () => {
    const f = parseReportFilters({ historicas: '0', comparar: '1', periodo: 'q2', year: '2025' }, { todayYmd: TODAY, legacyByDefault: true })
    expect(f.includeLegacy).toBe(false)
    expect(f.compare).toBe(true)
    expect(f.range?.from).toBe('2025-04-01')
    expect(f.previous?.from).toBe('2024-04-01')
  })

  it('periodo no válido devuelve error sin rango', () => {
    const f = parseReportFilters({ periodo: 'month', mes: '' }, { todayYmd: TODAY, legacyByDefault: true })
    expect(f.error).not.toBeNull()
    expect(f.range).toBeNull()
  })
})

describe('dinero en céntimos', () => {
  it('suma sin errores de coma flotante', () => {
    expect(0.1 + 0.2).not.toBe(0.3)
    expect(sumMoney([0.1, 0.2])).toBe(0.3)
    expect(toCents(19.99)).toBe(1999)
    expect(sumMoney([10.1, -10.1, 5.05])).toBe(5.05)
  })
  it('cociente seguro', () => {
    expect(ratio(1, 4)).toBe(0.25)
    expect(ratio(1, 0)).toBe(0)
  })
})

describe('filtros de IVA', () => {
  it('sin trimestre válido usa el trimestre actual; con él, ese trimestre', () => {
    expect(ivaFilters({}, TODAY).range?.label).toBe('T4 2026')
    expect(ivaFilters({ periodo: 'month' }, TODAY).range?.label).toBe('T4 2026')
    expect(ivaFilters({ periodo: 'q2', year: '2025' }, TODAY).range?.from).toBe('2025-04-01')
  })
})
