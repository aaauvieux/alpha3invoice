// Totales de los gastos de un proveedor. Función pura (sin base de datos), en céntimos.
import type { ExpensePaymentStatus } from '../supplier-payments/payment-status'
import { cents, fromCents } from './totals'

export type SupplierExpenseRow = {
  id: string
  invoiceNumber: string | null
  issueDate: string | null
  categoryName: string | null
  base: number
  vat: number
  total: number
  status: string
  // Estado de cobro/pago de expense_balances; null si el gasto aún no tiene saldo calculado.
  paymentStatus: ExpensePaymentStatus | null
}

export type SupplierExpenseTotals = { count: number; base: number; vat: number; total: number }

// Totales de los gastos confirmados. Los pendientes de revisar no suman: aún no son definitivos.
export function confirmedTotals(rows: readonly SupplierExpenseRow[]): SupplierExpenseTotals {
  const sums = rows
    .filter((row) => row.status === 'confirmed')
    .reduce(
      (acc, row) => ({
        count: acc.count + 1,
        base: acc.base + cents(row.base),
        vat: acc.vat + cents(row.vat),
        total: acc.total + cents(row.total),
      }),
      { count: 0, base: 0, vat: 0, total: 0 }
    )
  return { count: sums.count, base: fromCents(sums.base), vat: fromCents(sums.vat), total: fromCents(sums.total) }
}
