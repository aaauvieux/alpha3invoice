// Fechas en formularios: texto dd/mm/aaaa <-> YYYY-MM-DD. Solo día, sin zona horaria (ver lib/dates.ts).
import { isValidDateOnly } from './dates'

// 'YYYY-MM-DD' -> 'dd/mm/aaaa'. Vacío si no hay fecha válida.
export function formatDateInput(ymd: string | null | undefined): string {
  if (!ymd || !isValidDateOnly(ymd)) return ''
  const [y, m, d] = ymd.split('-')
  return `${d}/${m}/${y}`
}

export type DateInputParse = { ok: true; ymd: string } | { ok: false; reason: 'empty' | 'invalid' }

// Acepta dd/mm/aaaa, d/m/aaaa (también con guiones o puntos) y YYYY-MM-DD.
export function parseDateInput(text: string): DateInputParse {
  const raw = text.trim()
  if (raw === '') return { ok: false, reason: 'empty' }

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(raw)
  const human = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(raw)
  const match = iso ? [iso[1], iso[2], iso[3]] : human ? [human[3], human[2], human[1]] : null
  if (!match) return { ok: false, reason: 'invalid' }

  const ymd = `${match[0]}-${match[1].padStart(2, '0')}-${match[2].padStart(2, '0')}`
  return isValidDateOnly(ymd) ? { ok: true, ymd } : { ok: false, reason: 'invalid' }
}

// Fecha local de un 'YYYY-MM-DD' para el calendario (sólo para mostrar; el valor sale de las partes locales).
export function ymdToCalendarDate(ymd: string): Date | undefined {
  if (!isValidDateOnly(ymd)) return undefined
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// Partes locales de una fecha del calendario -> 'YYYY-MM-DD' (sin pasar por UTC).
export function calendarDateToYmd(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
