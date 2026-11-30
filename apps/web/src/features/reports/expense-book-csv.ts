// CSV del libro de facturas recibidas. Funciones puras (formato común de csv.ts: Excel en español).
import { csvDate, toCsv, type CsvValue } from '../../lib/csv'
import type { Book } from './expense-aggregate'

export function bookCsv(book: Book): string {
  const header = [
    'Fecha',
    'Nº factura',
    'NIF proveedor',
    'Proveedor',
    ...book.rates.map((rate) => `Base ${rate} %`),
    'Cuota IVA',
    'Total',
    'IVA deducible',
  ]
  const rows: CsvValue[][] = book.rows.map((row) => [
    csvDate(row.issueDate),
    row.invoiceNumber ?? '',
    row.supplierNif ?? '',
    row.supplierName ?? '',
    ...book.rates.map((rate) => row.baseByRate[String(rate)] ?? 0),
    row.vat,
    row.total,
    row.deductible ? 'Sí' : 'No',
  ])
  rows.push([
    '',
    '',
    '',
    'Totales',
    ...book.rates.map((rate) => book.totals.baseByRate[String(rate)] ?? 0),
    book.totals.vat,
    book.totals.total,
    '',
  ])
  return toCsv(header, rows)
}
