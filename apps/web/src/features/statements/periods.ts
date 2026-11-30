// Periodos del estado de cuenta. Solo día (YYYY-MM-DD), como texto; "hoy" es el día en Madrid.
import { isValidDateOnly } from '../../lib/dates'
import { shiftMonth } from '../dashboard/math'

export const PERIOD_PRESETS = ['year', 'last12', 'previous', 'all', 'custom'] as const
export type PeriodPreset = (typeof PERIOD_PRESETS)[number]

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  year: 'Este año',
  last12: 'Últimos 12 meses',
  previous: 'Año anterior',
  all: 'Todo',
  custom: 'Personalizado',
}

export type Period = {
  preset: PeriodPreset
  // null = sin límite. Con "from" se muestra la línea de saldo anterior.
  from: string | null
  to: string | null
  label: string
}

export type PeriodResult = { ok: true; period: Period } | { ok: false; error: string }

export function parsePreset(raw: string | undefined): PeriodPreset {
  return (PERIOD_PRESETS as readonly string[]).includes(raw ?? '') ? (raw as PeriodPreset) : 'year'
}

// Resuelve un periodo a fechas. "todayYmd" debe venir de todayInMadrid().
export function resolvePeriod(
  preset: PeriodPreset,
  todayYmd: string,
  custom: { from?: string; to?: string } = {}
): PeriodResult {
  const year = Number(todayYmd.slice(0, 4))
  switch (preset) {
    case 'year':
      return { ok: true, period: { preset, from: `${year}-01-01`, to: todayYmd, label: `${year}` } }
    case 'last12': {
      const from = `${shiftMonth(todayYmd, -11)}-01`
      return { ok: true, period: { preset, from, to: todayYmd, label: 'Últimos 12 meses' } }
    }
    case 'previous':
      return {
        ok: true,
        period: { preset, from: `${year - 1}-01-01`, to: `${year - 1}-12-31`, label: `${year - 1}` },
      }
    case 'all':
      return { ok: true, period: { preset, from: null, to: null, label: 'Todo' } }
    case 'custom': {
      const from = custom.from ?? ''
      const to = custom.to ?? ''
      if (!isValidDateOnly(from) || !isValidDateOnly(to)) {
        return { ok: false, error: 'Indica las dos fechas del periodo.' }
      }
      if (from > to) return { ok: false, error: 'La fecha de inicio no puede ser posterior a la de fin.' }
      return { ok: true, period: { preset, from, to, label: `${from} – ${to}` } }
    }
  }
}
