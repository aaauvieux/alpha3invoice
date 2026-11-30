// Cálculos del dashboard sin dependencias. Trabajan con fechas solo día (YYYY-MM-DD) como texto.

// Mes (YYYY-MM) desplazado n meses desde una fecha YYYY-MM-DD.
export function shiftMonth(ymd: string, months: number): string {
  const [y, m] = ymd.split('-').map(Number)
  const index = y * 12 + (m - 1) + months
  const year = Math.floor(index / 12)
  const month = (index % 12) + 1
  return `${year}-${String(month).padStart(2, '0')}`
}

// Variación relativa frente al periodo anterior (0,125 = +12,5 %). null si no hay base para comparar.
export function changeRatio(current: number, previous: number): number | null {
  if (previous === 0) return null
  return (current - previous) / previous
}
