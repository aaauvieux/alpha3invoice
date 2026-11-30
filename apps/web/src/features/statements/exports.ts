// Contenido CSV del estado de cuenta y de la antigüedad, y lectura del periodo de la URL. Funciones puras.
import { csvDate, toCsv, type CsvValue } from '../../lib/csv'
import { BUCKETS, type AgingTotals, type Bucket, type CustomerAging } from './aging'
import { parsePreset, resolvePeriod, type PeriodResult } from './periods'
import { round2, type StatementLine } from './statement'

export function ledgerCsv(lines: StatementLine[]): string {
  const header = ['Fecha', 'Documento', 'Concepto', 'Cargo', 'Abono', 'Saldo']
  const rows: CsvValue[][] = lines.map((line) => [
    line.kind === 'opening' ? '' : csvDate(line.date),
    line.number ?? '',
    line.description,
    line.kind === 'opening' || line.debit === 0 ? '' : line.debit,
    line.kind === 'opening' || line.credit === 0 ? '' : line.credit,
    line.balance,
  ])
  return toCsv(header, rows)
}

// Cabeceras sin signos al principio: Excel las leería como fórmula.
const CSV_BUCKET_HEADERS: Record<Bucket, string> = {
  current: 'Al corriente',
  '1-30': '1–30 días',
  '31-60': '31–60 días',
  '61-90': '61–90 días',
  '90+': 'Más de 90 días',
}

export function agingCsv(list: CustomerAging[], totals: AgingTotals): string {
  const header = ['Cliente', ...BUCKETS.map((bucket) => CSV_BUCKET_HEADERS[bucket]), 'Total', 'Nº facturas']
  const rows: CsvValue[][] = list.map((item) => [
    item.customerName?.trim() || 'Cliente final',
    ...BUCKETS.map((bucket) => item.buckets[bucket]),
    item.total,
    String(item.count), // recuento: entero, no importe
  ])
  rows.push(['Total', ...BUCKETS.map((bucket) => totals[bucket]), round2(totals.total), String(totals.count)])
  return toCsv(header, rows)
}

// Periodo a partir de los parámetros de la URL (periodo, desde, hasta). Valores ausentes = valores por defecto.
export function periodFromParams(
  raw: { periodo?: string | null; desde?: string | null; hasta?: string | null },
  todayYmd: string
): PeriodResult {
  return resolvePeriod(parsePreset(raw.periodo ?? undefined), todayYmd, {
    from: raw.desde ?? undefined,
    to: raw.hasta ?? undefined,
  })
}
