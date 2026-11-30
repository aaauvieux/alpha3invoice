// Fechas de la aplicación.
//
// Regla: las fechas "de día" (issue_date, operation_date, due_date, payment_date) viven en
// Postgres como DATE y llegan como 'YYYY-MM-DD'. NUNCA se parsean con new Date('YYYY-MM-DD'):
// eso es medianoche UTC y en zonas con desfase negativo muestra el día anterior.
// Se formatean con UTC explícito sobre Date.UTC(y, m-1, d).
//
// Los timestamps (created_at, issued_at, sent_at, caducidades) se muestran en Europe/Madrid.

const MADRID = 'Europe/Madrid'
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/

export type DateParts = { y: number; m: number; d: number }
export type DateOnlyStyle = 'long' | 'short'

// Descompone 'YYYY-MM-DD' y comprueba que es una fecha real (no 2026-02-30).
export function parseDateOnly(value: string): DateParts | null {
  const match = DATE_ONLY.exec(value)
  if (!match) return null
  const y = Number(match[1])
  const m = Number(match[2])
  const d = Number(match[3])
  const check = new Date(Date.UTC(y, m - 1, d))
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null
  return { y, m, d }
}

export function isValidDateOnly(value: string): boolean {
  return parseDateOnly(value) !== null
}

const longDateOnly = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const shortDateOnly = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
})

// '2026-11-29' -> '29 de noviembre de 2026' (long) o '29/11/2026' (short).
// Si el valor no es una fecha válida, se devuelve tal cual.
export function formatDateOnly(value: string, style: DateOnlyStyle = 'long'): string {
  const parts = parseDateOnly(value)
  if (!parts) return value
  const date = new Date(Date.UTC(parts.y, parts.m - 1, parts.d))
  return (style === 'long' ? longDateOnly : shortDateOnly).format(date)
}

// Fecha de hoy en Madrid como 'YYYY-MM-DD' (no la del navegador ni la del servidor).
const madridDay = new Intl.DateTimeFormat('en-CA', { timeZone: MADRID, year: 'numeric', month: '2-digit', day: '2-digit' })

export function todayInMadrid(now: Date = new Date()): string {
  return madridDay.format(now)
}

// Primer y último día del mes de una fecha 'YYYY-MM-DD'.
export function monthRange(value: string): { first: string; last: string } | null {
  const parts = parseDateOnly(value)
  if (!parts) return null
  const pad = (n: number) => String(n).padStart(2, '0')
  const lastDay = new Date(Date.UTC(parts.y, parts.m, 0)).getUTCDate()
  return {
    first: `${parts.y}-${pad(parts.m)}-01`,
    last: `${parts.y}-${pad(parts.m)}-${pad(lastDay)}`,
  }
}

const longTimestamp = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
  timeZone: MADRID,
})

const shortTimeTimestamp = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: MADRID,
})

// Timestamp (Date o ISO) en hora de Madrid. Con withTime añade la hora.
export function formatTimestamp(value: Date | string, options: { withTime?: boolean } = {}): string {
  const date = typeof value === 'string' ? new Date(value) : value
  return (options.withTime ? shortTimeTimestamp : longTimestamp).format(date)
}
