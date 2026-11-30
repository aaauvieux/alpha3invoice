// CSV de los informes (Excel en español). Funciones puras sobre las filas ya agregadas.
import { csvDate, toCsv, type CsvValue } from '../../lib/csv'
import type { BookRow, MethodRow, PeriodRow } from './aggregate'
import { methodLabel } from '../payments/status'

export function periodsCsv(rows: PeriodRow[]): string {
  const header = ['Periodo', 'Nº facturas', 'Nº rectificativas', 'Base imponible', 'IVA', 'Recargo', 'IRPF', 'Total']
  return toCsv(
    header,
    rows.map((r) => [r.label, String(r.invoices), String(r.rectifications), r.base, r.vat, r.surcharge, r.irpf, r.total])
  )
}

export function methodsCsv(rows: MethodRow[]): string {
  const header = ['Medio de pago', 'Nº cobros', 'Importe', '% del total']
  return toCsv(
    header,
    rows.map((r) => [methodLabel(r.method), String(r.count), r.amount, percentText(r.share)])
  )
}

// Libro registro de facturas expedidas (una fila por documento y tipo de IVA).
export function libroCsv(rows: BookRow[]): string {
  const header = [
    'Fecha expedición',
    'Fecha operación',
    'Número',
    'Tipo',
    'NIF destinatario',
    'Nombre destinatario',
    'Base imponible',
    'Tipo IVA',
    'Cuota IVA',
    'Tipo recargo',
    'Cuota recargo',
    'Retención IRPF',
    'Total',
  ]
  const lines: CsvValue[][] = rows.map((r) => [
    csvDate(r.issueDate),
    csvDate(r.operationDate),
    r.fullNumber,
    r.type,
    r.customerNif,
    r.customerName,
    r.base,
    r.vatRate,
    r.vat,
    r.surchargeRate,
    r.surcharge,
    r.irpf,
    r.total,
  ])
  return toCsv(header, lines)
}

// Porcentaje con una decimal y coma: 0,6667 -> "66,7" (sin signo %, la columna lo indica).
function percentText(share: number): string {
  return (Math.round(share * 1000) / 10).toFixed(1).replace('.', ',')
}
