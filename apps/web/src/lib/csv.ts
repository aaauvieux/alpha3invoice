// CSV para Excel en español: UTF-8 con BOM, separador ";", coma decimal, fechas dd/mm/aaaa y CRLF.
// Funciones puras, sin dependencias de servidor.

export type CsvValue = string | number | null | undefined

const BOM = '\uFEFF'
const SEPARATOR = ';'
const NEWLINE = '\r\n'
// Celdas que Excel interpretaría como fórmula. Se neutralizan con un apóstrofo.
const FORMULA_START = /^[=+\-@\t\r]/

export function csvNumber(value: number): string {
  if (!Number.isFinite(value)) return ''
  return value.toFixed(2).replace('.', ',')
}

// yyyy-mm-dd -> dd/mm/yyyy. Cualquier otro valor queda vacío.
export function csvDate(ymd: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd ?? '')
  return match ? `${match[3]}/${match[2]}/${match[1]}` : ''
}

export function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) return ''
  let text = typeof value === 'number' ? csvNumber(value) : value
  if (typeof value === 'string' && FORMULA_START.test(text)) text = `'${text}`
  if (/[";\r\n]/.test(text) || text !== text.trim()) return `"${text.replace(/"/g, '""')}"`
  return text
}

export function toCsv(header: string[], rows: CsvValue[][]): string {
  const lines = [header, ...rows].map((cells) => cells.map(csvCell).join(SEPARATOR))
  return BOM + lines.join(NEWLINE) + NEWLINE
}

// Nombre de fichero con fecha: <base>-<yyyy-mm-dd>.csv
export function csvFilename(base: string, ymd: string): string {
  const safe = base.replace(/[^A-Za-z0-9._-]/g, '-')
  return `${safe}-${ymd}.csv`
}
