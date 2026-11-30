// Estado de cobro/pago de un gasto (expense_balances.payment_status). Unión exacta según la base de datos.

const EXPENSE_PAYMENT_STATUSES = ['paid', 'overdue', 'partial', 'pending'] as const
export type ExpensePaymentStatus = (typeof EXPENSE_PAYMENT_STATUSES)[number]

// Valor de la base de datos a la unión. Lo que no coincide exactamente no se acepta (null).
export function asExpensePaymentStatus(value: string | null | undefined): ExpensePaymentStatus | null {
  return value !== null && value !== undefined && (EXPENSE_PAYMENT_STATUSES as readonly string[]).includes(value) ? (value as ExpensePaymentStatus) : null
}
