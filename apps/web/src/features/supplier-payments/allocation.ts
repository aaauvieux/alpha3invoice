// Reparto de un pago a proveedor entre sus gastos abiertos. Funciones puras, en céntimos.
import { fromCents, toCents } from '../reports/money'

// Gasto confirmado con saldo pendiente de pago.
export type OpenExpense = {
  id: string
  // Pendiente de pagar (total menos lo ya pagado), en euros.
  pending: number
  dueDate: string | null
  issueDate: string | null
  invoiceNumber: string | null
}

export type Allocation = { expenseId: string; amount: number }

const NO_DATE = '9999-12-31'

// Orden de pago: primero el vencimiento más antiguo; sin vencimiento, la fecha de emisión; sin fecha, al final.
export function sortOldestFirst(expenses: readonly OpenExpense[]): OpenExpense[] {
  return [...expenses].sort((a, b) => {
    const byDue = (a.dueDate ?? NO_DATE).localeCompare(b.dueDate ?? NO_DATE)
    if (byDue !== 0) return byDue
    return (a.issueDate ?? NO_DATE).localeCompare(b.issueDate ?? NO_DATE)
  })
}

// Reparte el importe empezando por el gasto más antiguo. Lo que no cubra ningún gasto queda a cuenta.
export function autoAllocate(amount: number, expenses: readonly OpenExpense[]): Allocation[] {
  let remaining = toCents(amount)
  const allocations: Allocation[] = []
  for (const expense of sortOldestFirst(expenses)) {
    if (remaining <= 0) break
    const share = Math.min(toCents(expense.pending), remaining)
    if (share > 0) {
      allocations.push({ expenseId: expense.id, amount: fromCents(share) })
      remaining -= share
    }
  }
  return allocations
}

export type AllocationCheck =
  | { ok: true; allocated: number; unallocated: number }
  | { ok: false; error: string }

// Valida el reparto antes de registrar el pago: importes positivos, gastos abiertos, sin repetidos,
// nunca más de lo pendiente de cada gasto ni más que el importe del pago.
export function checkAllocations(amount: number, allocations: readonly Allocation[], expenses: readonly OpenExpense[]): AllocationCheck {
  if (!(amount > 0)) return { ok: false, error: 'El importe del pago debe ser mayor que cero.' }
  const open = new Map(expenses.map((expense) => [expense.id, expense]))
  const seen = new Set<string>()
  let allocatedCents = 0

  for (const allocation of allocations) {
    if (!(allocation.amount > 0)) return { ok: false, error: 'Cada importe repartido debe ser mayor que cero.' }
    const expense = open.get(allocation.expenseId)
    if (!expense) return { ok: false, error: 'Uno de los gastos ya no está abierto. Recarga la página.' }
    if (seen.has(allocation.expenseId)) return { ok: false, error: 'Un mismo gasto aparece dos veces en el reparto.' }
    seen.add(allocation.expenseId)
    const part = toCents(allocation.amount)
    if (part > toCents(expense.pending)) {
      return { ok: false, error: `El importe repartido supera lo pendiente de la factura ${expense.invoiceNumber ?? ''}`.trim() }
    }
    allocatedCents += part
  }

  if (allocatedCents > toCents(amount)) return { ok: false, error: 'El reparto supera el importe del pago.' }
  return { ok: true, allocated: fromCents(allocatedCents), unallocated: fromCents(toCents(amount) - allocatedCents) }
}
