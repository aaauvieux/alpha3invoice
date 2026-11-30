import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/supabase/fetch-all'
import { toCents, fromCents } from '../reports/money'
import type { OpenExpense } from './allocation'
import { asExpensePaymentStatus, type ExpensePaymentStatus } from './payment-status'
import { SUPPLIER_PAYMENT_PAGE_SIZE, type SupplierPaymentFilters } from './search'

export type SupplierPaymentRow = {
  id: string
  fullNumber: string | null
  paymentDate: string
  method: string
  amount: number
  status: string
  supplierId: string
  supplierName: string | null
  // Importe repartido entre facturas (el resto queda a cuenta).
  applied: number
}

function applyFilters<Q extends { gte: (c: string, v: string) => Q; lte: (c: string, v: string) => Q; eq: (c: string, v: string) => Q }>(query: Q, tenantId: string, filters: SupplierPaymentFilters): Q {
  let q = query.eq('tenant_id', tenantId)
  if (filters.desde) q = q.gte('payment_date', filters.desde)
  if (filters.hasta) q = q.lte('payment_date', filters.hasta)
  if (filters.supplierId) q = q.eq('supplier_id', filters.supplierId)
  if (filters.method) q = q.eq('method', filters.method)
  if (filters.status !== 'todos') q = q.eq('status', filters.status)
  return q
}

// Listado paginado, con el importe repartido de cada pago.
export async function listSupplierPayments(tenantId: string, filters: SupplierPaymentFilters) {
  const supabase = await createClient()
  const from = (filters.page - 1) * SUPPLIER_PAYMENT_PAGE_SIZE
  const to = from + SUPPLIER_PAYMENT_PAGE_SIZE - 1
  const { data, count, error } = await applyFilters(
    supabase.from('supplier_payments').select('id, full_number, payment_date, method, amount, status, supplier_id, suppliers(legal_name)', { count: 'exact' }),
    tenantId,
    filters
  )
    .order('payment_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to)
  if (error) throw new Error(`No se pudieron cargar los pagos: ${error.message}`)

  const ids = (data ?? []).map((row) => row.id)
  const applied = new Map<string, number>()
  if (ids.length > 0) {
    const { data: summaries, error: summaryError } = await supabase
      .from('supplier_payment_summaries')
      .select('payment_id, applied')
      .eq('tenant_id', tenantId)
      .in('payment_id', ids)
    if (summaryError) throw new Error(`No se pudo calcular el reparto: ${summaryError.message}`)
    for (const row of summaries ?? []) if (row.payment_id) applied.set(row.payment_id, Number(row.applied ?? 0))
  }

  const items: SupplierPaymentRow[] = (data ?? []).map((row) => ({
    id: row.id,
    fullNumber: row.full_number,
    paymentDate: row.payment_date,
    method: row.method,
    amount: Number(row.amount),
    status: row.status,
    supplierId: row.supplier_id,
    supplierName: row.suppliers?.legal_name ?? null,
    applied: applied.get(row.id) ?? 0,
  }))
  return { items, total: count ?? 0 }
}

// Suma de importes de los pagos activos del filtro (todas las páginas).
export async function sumActiveSupplierPayments(tenantId: string, filters: SupplierPaymentFilters): Promise<{ count: number; total: number }> {
  const supabase = await createClient()
  const rows = await fetchAll<{ id: string; amount: number }>((from, to) =>
    applyFilters(supabase.from('supplier_payments').select('id, amount'), tenantId, { ...filters, status: 'active' })
      .order('id')
      .range(from, to)
  )
  return { count: rows.length, total: fromFloatSum(rows.map((r) => Number(r.amount))) }
}

function fromFloatSum(values: number[]): number {
  return fromCents(values.reduce((acc, value) => acc + toCents(value), 0))
}

export async function getSupplierPayment(tenantId: string, id: string) {
  const supabase = await createClient()
  const { data: payment, error } = await supabase
    .from('supplier_payments')
    .select('id, full_number, payment_date, method, amount, reference, notes, status, cancel_reason, cancelled_at, supplier_id, suppliers(legal_name)')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (error) throw new Error(`No se pudo cargar el pago: ${error.message}`)
  if (!payment) return null

  const { data: allocations, error: allocError } = await supabase
    .from('supplier_payment_allocations')
    .select('expense_id, amount')
    .eq('payment_id', id)
    .eq('tenant_id', tenantId)
  if (allocError) throw new Error(`No se pudo cargar el reparto: ${allocError.message}`)

  const expenseIds = (allocations ?? []).map((a) => a.expense_id)
  const { data: expenses } = expenseIds.length
    ? await supabase.from('expenses').select('id, invoice_number, issue_date, total').eq('tenant_id', tenantId).in('id', expenseIds)
    : { data: [] as { id: string; invoice_number: string | null; issue_date: string | null; total: number }[] }
  const byId = new Map((expenses ?? []).map((e) => [e.id, e]))

  return {
    payment,
    supplierName: payment.suppliers?.legal_name ?? null,
    allocations: (allocations ?? []).map((a) => ({
      expenseId: a.expense_id,
      amount: Number(a.amount),
      invoiceNumber: byId.get(a.expense_id)?.invoice_number ?? null,
      issueDate: byId.get(a.expense_id)?.issue_date ?? null,
      total: Number(byId.get(a.expense_id)?.total ?? 0),
    })),
  }
}

// Gastos confirmados de un proveedor con saldo pendiente, según expense_balances.
export async function openExpensesOfSupplier(tenantId: string, supplierId: string): Promise<(OpenExpense & { total: number; status: string })[]> {
  const supabase = await createClient()
  const expenses = await fetchAll<{ id: string; invoice_number: string | null; issue_date: string | null; due_date: string | null; total: number }>((from, to) =>
    supabase
      .from('expenses')
      .select('id, invoice_number, issue_date, due_date, total')
      .eq('tenant_id', tenantId)
      .eq('supplier_id', supplierId)
      .eq('status', 'confirmed')
      .order('id')
      .range(from, to)
  )
  const balances = await fetchAll<{ expense_id: string | null; balance: number | null }>((from, to) =>
    supabase
      .from('expense_balances')
      .select('expense_id, balance')
      .eq('tenant_id', tenantId)
      .eq('supplier_id', supplierId)
      .order('expense_id')
      .range(from, to)
  )
  const pending = new Map(balances.filter((b) => b.expense_id).map((b) => [b.expense_id as string, Number(b.balance ?? 0)]))

  return expenses
    .map((e) => ({
      id: e.id,
      pending: pending.get(e.id) ?? 0,
      dueDate: e.due_date,
      issueDate: e.issue_date,
      invoiceNumber: e.invoice_number,
      total: Number(e.total),
      status: 'confirmed',
    }))
    .filter((e) => e.pending > 0)
}

// Estado de cuenta del proveedor (función supplier_statement de la base de datos).
export async function supplierStatementRows(tenantId: string, supplierId: string, from: string, to: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('supplier_statement', { p_supplier: supplierId, p_from: from, p_to: to })
  if (error) throw new Error(`No se pudo cargar el estado de cuenta: ${error.message}`)
  return data ?? []
}

// Saldo pendiente por proveedor (supplier_balances), para la lista de proveedores.
export async function supplierBalances(tenantId: string, supplierIds: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>()
  if (supplierIds.length === 0) return map
  const supabase = await createClient()
  const { data, error } = await supabase.from('supplier_balances').select('supplier_id, balance').eq('tenant_id', tenantId).in('supplier_id', supplierIds)
  if (error) throw new Error(`No se pudieron cargar los saldos: ${error.message}`)
  for (const row of data ?? []) if (row.supplier_id) map.set(row.supplier_id, Number(row.balance ?? 0))
  return map
}

// Estado de pago de los gastos (para listas y ficha de gasto).
export async function expensePaymentStatuses(tenantId: string, expenseIds: string[]) {
  const map = new Map<string, { paymentStatus: ExpensePaymentStatus | null; balance: number; paid: number }>()
  if (expenseIds.length === 0) return map
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('expense_balances')
    .select('expense_id, payment_status, balance, paid')
    .eq('tenant_id', tenantId)
    .in('expense_id', expenseIds)
  if (error) throw new Error(`No se pudo cargar el estado de pago: ${error.message}`)
  for (const row of data ?? []) {
    if (row.expense_id) map.set(row.expense_id, { paymentStatus: asExpensePaymentStatus(row.payment_status), balance: Number(row.balance ?? 0), paid: Number(row.paid ?? 0) })
  }
  return map
}
