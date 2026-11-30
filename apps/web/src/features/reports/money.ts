// Aritmética monetaria sin errores de coma flotante: las sumas se hacen en céntimos enteros.

export const toCents = (amount: number): number => Math.round(amount * 100)

export const fromCents = (cents: number): number => cents / 100

// Suma exacta a dos decimales.
export function sumMoney(values: readonly number[]): number {
  return fromCents(values.reduce((sum, value) => sum + toCents(value), 0))
}

// Cociente seguro para porcentajes (0 si el total es 0). 0,25 = 25 %.
export function ratio(part: number, whole: number): number {
  return whole === 0 ? 0 : part / whole
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

// Variación relativa frente al periodo anterior (0,125 = +12,5 %). Null si no hay base para comparar.
export function changeOf(current: number, previous: number): number | null {
  if (previous === 0) return null
  return (current - previous) / Math.abs(previous)
}
