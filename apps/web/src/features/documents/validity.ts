// Fechas de validez y caducidad de presupuestos. Solo día (YYYY-MM-DD), aritmética en UTC: sin desfase de zona.

// Suma días a una fecha YYYY-MM-DD. Devuelve null si la fecha no es válida.
export function addDaysYmd(ymd: string, days: number): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd)
  if (!match) return null
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days))
  return date.toISOString().slice(0, 10)
}

export const QUOTE_VALID_DAYS = 30

export function defaultValidUntil(issueYmd: string): string | null {
  return addDaysYmd(issueYmd, QUOTE_VALID_DAYS)
}

// Caducado: válido hasta anterior a hoy (ambas fechas en Madrid, como texto).
export function isExpired(validUntil: string | null, todayYmd: string): boolean {
  return validUntil !== null && validUntil < todayYmd
}
