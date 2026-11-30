// Estado de cuenta de un proveedor: filas de supplier_statement con saldo acumulado y CSV. Funciones puras.
import { csvDate, toCsv, type CsvValue } from '../../lib/csv'

// Tipos de fila exactos de supplier_statement (verificados en la base de datos).
type SupplierStatementRowType = 'opening' | 'expense' | 'payment'

// Forma de una fila tal como llega de la RPC (row_type sin tipar en el cliente de Supabase).
export type SupplierStatementRpcRow = {
  row_type: string
  sort_key: number
  movement_date: string | null
  number: string | null
  description: string
  invoice_amount: number | null
  payment_amount: number | null
  balance: number
  expense_id: string | null
  payment_id: string | null
}

export type SupplierStatementLine = {
  kind: 'opening' | 'invoice' | 'payment'
  date: string | null
  number: string | null
  description: string
  invoice: number
  payment: number
  balance: number
  expenseId: string | null
  paymentId: string | null
}

const round2 = (value: number) => Math.round(value * 100) / 100

// Coincidencia exacta: un tipo desconocido es un error de esquema, no se adivina.
function kindOf(rowType: string): SupplierStatementLine['kind'] {
  switch (rowType as SupplierStatementRowType) {
    case 'opening':
      return 'opening'
    case 'expense':
      return 'invoice'
    case 'payment':
      return 'payment'
    default:
      throw new Error(`Tipo de movimiento desconocido en el estado de cuenta: ${rowType}`)
  }
}

export function toSupplierStatementLines(rows: readonly SupplierStatementRpcRow[]): SupplierStatementLine[] {
  return rows.map((row) => ({
    kind: kindOf(row.row_type),
    date: row.movement_date || null,
    number: row.number || null,
    description: row.description,
    invoice: round2(Number(row.invoice_amount ?? 0)),
    payment: round2(Number(row.payment_amount ?? 0)),
    balance: round2(Number(row.balance)),
    expenseId: row.expense_id || null,
    paymentId: row.payment_id || null,
  }))
}

// Totales del periodo: lo facturado, lo pagado y el saldo al final.
export function supplierStatementSummary(lines: readonly SupplierStatementLine[]) {
  const movements = lines.filter((line) => line.kind !== 'opening')
  const invoiced = round2(movements.reduce((sum, line) => sum + line.invoice, 0))
  const paid = round2(movements.reduce((sum, line) => sum + line.payment, 0))
  const opening = lines.find((line) => line.kind === 'opening')?.balance ?? 0
  const closing = lines.length > 0 ? lines[lines.length - 1].balance : opening
  return { opening, invoiced, paid, closing: round2(closing) }
}

export function supplierStatementCsv(lines: readonly SupplierStatementLine[]): string {
  const header = ['Fecha', 'Documento', 'Concepto', 'Factura', 'Pago', 'Saldo']
  const rows: CsvValue[][] = lines.map((line) => [
    line.kind === 'opening' ? '' : csvDate(line.date),
    line.number ?? '',
    line.description,
    line.kind === 'invoice' ? line.invoice : '',
    line.kind === 'payment' ? line.payment : '',
    line.balance,
  ])
  return toCsv(header, rows)
}
