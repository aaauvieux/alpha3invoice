import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/supabase/fetch-all'
import type { SupplierExpenseRow } from './supplier-summary'
import { asExpensePaymentStatus } from '../supplier-payments/payment-status'

// Gastos de un proveedor, con categoría y estado de pago (expense_balances) si existe.
export async function listSupplierExpenses(tenantId: string, supplierId: string): Promise<SupplierExpenseRow[]> {
  const supabase = await createClient()

  const expenses = await fetchAll<{
    id: string
    invoice_number: string | null
    issue_date: string | null
    tax_base: number
    vat_total: number
    total: number
    status: string
    expense_categories: { name: string } | null
  }>((from, to) =>
    supabase
      .from('expenses')
      .select('id, invoice_number, issue_date, tax_base, vat_total, total, status, expense_categories(name)')
      .eq('tenant_id', tenantId)
      .eq('supplier_id', supplierId)
      .order('issue_date', { ascending: false, nullsFirst: false })
      .order('id')
      .range(from, to)
  )

  const balances = await fetchAll<{ expense_id: string | null; payment_status: string | null }>((from, to) =>
    supabase
      .from('expense_balances')
      .select('expense_id, payment_status')
      .eq('tenant_id', tenantId)
      .eq('supplier_id', supplierId)
      .order('expense_id')
      .range(from, to)
  )
  const paymentByExpense = new Map(balances.filter((b) => b.expense_id).map((b) => [b.expense_id as string, asExpensePaymentStatus(b.payment_status)]))

  return expenses.map((row) => ({
    id: row.id,
    invoiceNumber: row.invoice_number,
    issueDate: row.issue_date,
    categoryName: row.expense_categories?.name ?? null,
    base: Number(row.tax_base),
    vat: Number(row.vat_total),
    total: Number(row.total),
    status: row.status,
    paymentStatus: paymentByExpense.get(row.id) ?? null,
  }))
}
