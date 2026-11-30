// Reparto de cobros entre facturas. Funciones puras: trabajan en céntimos enteros.

export type OpenInvoice = {
  id: string
  dueDate: string | null
  issueDate: string | null
  // Importe pendiente de cobro (saldo de document_balances), en euros.
  pending: number
}

export type Allocation = { document_id: string; amount: number }

const cents = (value: number) => Math.round(value * 100)
const euros = (value: number) => Math.round(value) / 100

// Orden de cobro: vencimiento más antiguo primero (sin vencimiento al final), luego fecha de emisión y después id.
export function fifoOrder(invoices: OpenInvoice[]): OpenInvoice[] {
  return [...invoices].sort((a, b) => {
    if (a.dueDate !== b.dueDate) {
      if (a.dueDate === null) return 1
      if (b.dueDate === null) return -1
      return a.dueDate < b.dueDate ? -1 : 1
    }
    if (a.issueDate !== b.issueDate) {
      if (a.issueDate === null) return 1
      if (b.issueDate === null) return -1
      return a.issueDate < b.issueDate ? -1 : 1
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  })
}

// Reparte un importe FIFO sobre las facturas abiertas. remainder = lo que no tiene factura (saldo a favor).
export function allocateFifo(invoices: OpenInvoice[], amount: number): { allocations: Allocation[]; remainder: number } {
  let left = cents(amount)
  const allocations: Allocation[] = []
  for (const invoice of fifoOrder(invoices)) {
    if (left <= 0) break
    const pending = cents(invoice.pending)
    if (pending <= 0) continue
    const take = Math.min(pending, left)
    allocations.push({ document_id: invoice.id, amount: euros(take) })
    left -= take
  }
  return { allocations, remainder: euros(left) }
}

// Validación del reparto en el cliente (la BD vuelve a validar). Devuelve mensajes en español.
export function validateAllocations(input: {
  amount: number
  allocations: Allocation[]
  invoices: OpenInvoice[]
}): string[] {
  const errors: string[] = []
  const byId = new Map(input.invoices.map((invoice) => [invoice.id, invoice]))
  const total = input.allocations.reduce((sum, allocation) => sum + cents(allocation.amount), 0)

  if (cents(input.amount) <= 0) errors.push('El importe del cobro debe ser mayor que cero.')
  if (total > cents(input.amount)) errors.push('El reparto supera el importe del cobro.')
  for (const allocation of input.allocations) {
    if (cents(allocation.amount) <= 0) {
      errors.push('Cada importe repartido debe ser mayor que cero.')
      continue
    }
    const invoice = byId.get(allocation.document_id)
    if (!invoice) {
      errors.push('Hay una factura que no está entre las pendientes del cliente.')
      continue
    }
    if (cents(allocation.amount) > cents(invoice.pending)) {
      errors.push(`El importe repartido supera lo pendiente de ${invoice.id.slice(0, 8)}.`)
    }
  }
  return errors
}

// Lo que queda sin repartir del cobro: saldo a favor del cliente.
export function unappliedOf(amount: number, allocations: Allocation[]): number {
  return euros(cents(amount) - allocations.reduce((sum, allocation) => sum + cents(allocation.amount), 0))
}
