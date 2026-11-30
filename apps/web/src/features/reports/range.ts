// Rangos de los informes (año, trimestre, mes o fechas libres). Solo día, YYYY-MM-DD; "hoy" es el día en Madrid.
import { isValidDateOnly } from '../../lib/dates'
import { shiftMonth } from '../dashboard/math'

export const REPORT_PERIODS = ['year', 'q1', 'q2', 'q3', 'q4', 'month', 'custom'] as const
export type ReportPeriod = (typeof REPORT_PERIODS)[number]

export const PERIOD_LABELS: Record<ReportPeriod, string> = {
  year: 'Año completo',
  q1: 'T1 (ene–mar)',
  q2: 'T2 (abr–jun)',
  q3: 'T3 (jul–sep)',
  q4: 'T4 (oct–dic)',
  month: 'Mes',
  custom: 'Personalizado',
}

export type ReportRange = {
  from: string
  to: string
  label: string
  // Meses incluidos, como 'YYYY-MM'.
  months: string[]
}

export type RangeInput = {
  year: number
  periodo: ReportPeriod
  mes?: number | null
  desde?: string | null
  hasta?: string | null
}

export type RangeResult = { ok: true; range: ReportRange } | { ok: false; error: string }

const MONTH_NAMES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

export function parsePeriod(raw: string | null | undefined): ReportPeriod {
  return (REPORT_PERIODS as readonly string[]).includes(raw ?? '') ? (raw as ReportPeriod) : 'year'
}

// Año válido entre 2000 y 2100; cualquier otro valor usa el año actual en Madrid.
export function parseYear(raw: string | null | undefined, todayYmd: string): number {
  const value = Number(raw)
  return Number.isInteger(value) && value >= 2000 && value <= 2100 ? value : Number(todayYmd.slice(0, 4))
}

export function currentQuarter(todayYmd: string): number {
  return Math.floor((Number(todayYmd.slice(5, 7)) - 1) / 3) + 1
}

// Último día de un mes (YYYY-MM -> YYYY-MM-DD).
function lastDayOf(year: number, month: number): string {
  const day = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

// Meses entre dos fechas (incluidos), como 'YYYY-MM'.
export function monthsBetween(from: string, to: string): string[] {
  const months: string[] = []
  let key = from.slice(0, 7)
  const last = to.slice(0, 7)
  while (key <= last) {
    months.push(key)
    key = shiftMonth(`${key}-01`, 1)
  }
  return months
}

export function resolveRange(input: RangeInput): RangeResult {
  const y = input.year
  switch (input.periodo) {
    case 'year':
      return ok(`${y}-01-01`, `${y}-12-31`, `${y}`)
    case 'q1':
    case 'q2':
    case 'q3':
    case 'q4': {
      const q = Number(input.periodo.slice(1))
      const first = (q - 1) * 3 + 1
      const last = first + 2
      return ok(`${y}-${pad(first)}-01`, lastDayOf(y, last), `T${q} ${y}`)
    }
    case 'month': {
      const month = input.mes
      if (!month || !Number.isInteger(month) || month < 1 || month > 12) {
        return { ok: false, error: 'Indica el mes del periodo.' }
      }
      return ok(`${y}-${pad(month)}-01`, lastDayOf(y, month), `${capitalize(MONTH_NAMES[month - 1])} ${y}`)
    }
    case 'custom': {
      const from = input.desde ?? ''
      const to = input.hasta ?? ''
      if (!isValidDateOnly(from) || !isValidDateOnly(to)) return { ok: false, error: 'Indica las dos fechas del periodo.' }
      if (from > to) return { ok: false, error: 'La fecha de inicio no puede ser posterior a la de fin.' }
      return ok(from, to, `${from} – ${to}`)
    }
  }
}

function ok(from: string, to: string, label: string): RangeResult {
  return { ok: true, range: { from, to, label, months: monthsBetween(from, to) } }
}

// Mismo periodo del año anterior (29 de febrero se ajusta al 28).
export function previousYearRange(range: ReportRange): ReportRange {
  const from = shiftYear(range.from)
  const to = shiftYear(range.to)
  return { from, to, label: `${range.label} (año anterior)`, months: monthsBetween(from, to) }
}

function shiftYear(ymd: string): string {
  const shifted = `${Number(ymd.slice(0, 4)) - 1}${ymd.slice(4)}`
  return isValidDateOnly(shifted) ? shifted : shifted.replace(/-02-29$/, '-02-28')
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
