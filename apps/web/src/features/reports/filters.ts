// Filtros de los informes, guardados en la URL. Funciones puras.
import { parsePeriod, parseYear, previousYearRange, resolveRange, currentQuarter, type ReportPeriod, type ReportRange } from './range'

export type ReportFilters = {
  year: number
  periodo: ReportPeriod
  mes: number | null
  desde: string | null
  hasta: string | null
  includeLegacy: boolean
  compare: boolean
  range: ReportRange | null
  previous: ReportRange | null
  error: string | null
}

type Raw = Record<string, string | undefined>

// "historicas" y "comparar" llegan como '1' / '0'. Sin valor usa el valor por defecto del informe.
function flag(raw: string | undefined, fallback: boolean): boolean {
  if (raw === '1') return true
  if (raw === '0') return false
  return fallback
}

export function parseReportFilters(
  raw: Raw,
  options: { todayYmd: string; legacyByDefault: boolean; compareByDefault?: boolean }
): ReportFilters {
  const year = parseYear(raw.year, options.todayYmd)
  const periodo = parsePeriod(raw.periodo)
  const mes = raw.mes ? Number(raw.mes) : null
  const desde = raw.desde || null
  const hasta = raw.hasta || null
  const includeLegacy = flag(raw.historicas, options.legacyByDefault)
  const compare = flag(raw.comparar, options.compareByDefault ?? false)

  const resolved = resolveRange({ year, periodo, mes, desde, hasta })
  if (!resolved.ok) {
    return { year, periodo, mes, desde, hasta, includeLegacy, compare, range: null, previous: null, error: resolved.error }
  }
  return {
    year,
    periodo,
    mes,
    desde,
    hasta,
    includeLegacy,
    compare,
    range: resolved.range,
    previous: compare ? previousYearRange(resolved.range) : null,
    error: null,
  }
}

// Trimestre por defecto (IVA): el actual en Madrid.
export function defaultQuarter(todayYmd: string): { year: number; quarter: ReportPeriod } {
  return { year: Number(todayYmd.slice(0, 4)), quarter: `q${currentQuarter(todayYmd)}` as ReportPeriod }
}

// Parámetros de la URL para enlaces (CSV, PDF) con los mismos filtros.
export function filtersQuery(filters: Pick<ReportFilters, 'year' | 'periodo' | 'mes' | 'desde' | 'hasta' | 'includeLegacy' | 'compare'>): string {
  const params = new URLSearchParams({
    year: String(filters.year),
    periodo: filters.periodo,
    historicas: filters.includeLegacy ? '1' : '0',
    comparar: filters.compare ? '1' : '0',
  })
  if (filters.mes) params.set('mes', String(filters.mes))
  if (filters.periodo === 'custom') {
    if (filters.desde) params.set('desde', filters.desde)
    if (filters.hasta) params.set('hasta', filters.hasta)
  }
  return params.toString()
}

export const QUARTER_PERIODS = ['q1', 'q2', 'q3', 'q4'] as const

// IVA: el periodo es siempre un trimestre. Sin valor válido se usa el trimestre actual (Madrid).
export function ivaFilters(raw: Raw, todayYmd: string): ReportFilters {
  const periodo = (QUARTER_PERIODS as readonly string[]).includes(raw.periodo ?? '') ? raw.periodo : `q${currentQuarter(todayYmd)}`
  return parseReportFilters({ ...raw, periodo }, { todayYmd, legacyByDefault: true })
}
