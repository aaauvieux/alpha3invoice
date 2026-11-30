// Validez del enlace compartido. Sólo se admiten 7, 30 o 90 días.

export const SHARE_DAY_OPTIONS = [7, 30, 90] as const
export type ShareDays = (typeof SHARE_DAY_OPTIONS)[number]
export const DEFAULT_SHARE_DAYS: ShareDays = 30

// Acepta números o cadenas ("30"). Undefined o vacío usa el valor por defecto.
// Cualquier otro valor se rechaza (null) en lugar de convertirse en otro plazo.
export function parseShareDays(value: unknown): ShareDays | null {
  if (value === undefined || value === null || value === '') return DEFAULT_SHARE_DAYS
  const numeric = typeof value === 'number' ? value : typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN
  return (SHARE_DAY_OPTIONS as readonly number[]).includes(numeric) ? (numeric as ShareDays) : null
}

export function shareDaysToSeconds(days: ShareDays): number {
  return days * 86400
}
