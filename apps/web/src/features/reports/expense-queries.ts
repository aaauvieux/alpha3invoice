import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/supabase/fetch-all'
import type { ExpenseFact } from './expense-aggregate'
import type { InputVatFact } from './input-vat'
import type { ReportRange } from './range'

// Líneas de IVA de gastos en el periodo (input_vat_facts). Incluye las no deducibles, que salen en el libro.
export async function getInputVatFacts(tenantId: string, range: ReportRange): Promise<(InputVatFact & { issueDate: string | null })[]> {
  const supabase = await createClient()
  const rows = await fetchAll<{
    expense_id: string | null
    line_id: string | null
    issue_date: string | null
    quarter: number | null
    vat_rate: number | null
    base: number | null
    vat_amount: number | null
    vat_deductible: boolean | null
  }>((from, to) =>
    supabase
      .from('input_vat_facts')
      .select('expense_id, line_id, issue_date, quarter, vat_rate, base, vat_amount, vat_deductible')
      .eq('tenant_id', tenantId)
      .gte('issue_date', range.from)
      .lte('issue_date', range.to)
      .order('line_id')
      .range(from, to)
  )
  return rows
    .filter((row) => row.expense_id !== null)
    .map((row) => ({
      expenseId: row.expense_id as string,
      issueDate: row.issue_date,
      quarter: row.quarter,
      vatRate: row.vat_rate === null ? null : Number(row.vat_rate),
      base: Number(row.base ?? 0),
      vatAmount: Number(row.vat_amount ?? 0),
      deductible: row.vat_deductible !== false,
    }))
}

// Gastos confirmados del periodo con sus tipos de IVA, para el libro y los gráficos.
export async function getExpenseFacts(tenantId: string, range: ReportRange): Promise<ExpenseFact[]> {
  const supabase = await createClient()
  const expenses = await fetchAll<{
    id: string
    issue_date: string | null
    supplier_id: string | null
    supplier_name: string | null
    supplier_nif: string | null
    invoice_number: string | null
    total: number
    vat_total: number
    vat_deductible: boolean
    expense_categories: { name: string } | null
  }>((from, to) =>
    supabase
      .from('expenses')
      .select('id, issue_date, supplier_id, supplier_name, supplier_nif, invoice_number, total, vat_total, vat_deductible, expense_categories(name)')
      .eq('tenant_id', tenantId)
      .eq('status', 'confirmed')
      .gte('issue_date', range.from)
      .lte('issue_date', range.to)
      .order('id')
      .range(from, to)
  )

  const lines = await getInputVatFacts(tenantId, range)
  const ratesByExpense = new Map<string, { vatRate: number; base: number; vat: number }[]>()
  for (const line of lines) {
    if (line.vatRate === null) continue
    const list = ratesByExpense.get(line.expenseId) ?? []
    list.push({ vatRate: line.vatRate, base: line.base, vat: line.vatAmount })
    ratesByExpense.set(line.expenseId, list)
  }

  return expenses.map((row) => ({
    id: row.id,
    issueDate: row.issue_date,
    supplierId: row.supplier_id,
    supplierName: row.supplier_name,
    supplierNif: row.supplier_nif,
    invoiceNumber: row.invoice_number,
    categoryName: row.expense_categories?.name ?? null,
    total: Number(row.total),
    vat: Number(row.vat_total),
    deductible: row.vat_deductible,
    rates: ratesByExpense.get(row.id) ?? [],
  }))
}
