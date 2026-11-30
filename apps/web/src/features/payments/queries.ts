import 'server-only'
import { createClient } from '@/lib/supabase/server'

export const PAYMENTS_PAGE_SIZE = 25

export type ReceiptFilters = {
  q: string
  desde: string
  hasta: string
  cliente: string
  metodo: string
  estado: string // 'todos' | 'active' | 'cancelled'
  page: number
}

export type ReceiptRow = {
  id: string
  fullNumber: string | null
  paymentDate: string | null
  customerId: string | null
  customerName: string | null
  method: string
  reference: string | null
  amount: number
  applied: number
  unapplied: number
  status: string
}

export type OpenInvoiceRow = {
  id: string
  fullNumber: string | null
  issueDate: string | null
  dueDate: string | null
  total: number
  paid: number
  balance: number
  paymentStatus: string | null
  customerId: string | null
  invoiceType: string | null
}

// Cobros del tenant (vista payment_summaries) con filtros y totales del conjunto filtrado.
export async function listReceipts(tenantId: string, filters: ReceiptFilters) {
  const supabase = await createClient()
  const from = (filters.page - 1) * PAYMENTS_PAGE_SIZE
  const to = from + PAYMENTS_PAGE_SIZE - 1

  const apply = <Q extends { gte: (c: string, v: string) => Q; lte: (c: string, v: string) => Q; eq: (c: string, v: string) => Q; or: (f: string) => Q }>(
    query: Q
  ): Q => {
    let q = query.eq('tenant_id', tenantId)
    if (filters.desde) q = q.gte('payment_date', filters.desde)
    if (filters.hasta) q = q.lte('payment_date', filters.hasta)
    if (filters.cliente) q = q.eq('customer_id', filters.cliente)
    if (filters.metodo) q = q.eq('method', filters.metodo)
    if (filters.estado === 'active' || filters.estado === 'cancelled') q = q.eq('status', filters.estado)
    if (filters.q) {
      const term = `%${filters.q}%`
      q = q.or(`full_number.ilike.${term},reference.ilike.${term}`)
    }
    return q
  }

  const base = supabase.from('payment_summaries').select('payment_id, customer_id, full_number, payment_date, amount, method, status, applied, unapplied', { count: 'exact' })
  const { data, count, error } = await apply(base).order('payment_date', { ascending: false }).order('full_number', { ascending: false }).range(from, to)
  if (error) throw new Error(`No se pudieron cargar los cobros: ${error.message}`)

  const sums = supabase.from('payment_summaries').select('amount, applied, unapplied')
  const { data: sumRows, error: sumError } = await apply(sums)
  if (sumError) throw new Error(`No se pudieron sumar los cobros: ${sumError.message}`)
  const totals = (sumRows ?? []).reduce<{ amount: number; applied: number; unapplied: number }>(
    (acc, row) => ({
      amount: acc.amount + Number(row.amount ?? 0),
      applied: acc.applied + Number(row.applied ?? 0),
      unapplied: acc.unapplied + Number(row.unapplied ?? 0),
    }),
    { amount: 0, applied: 0, unapplied: 0 }
  )

  const customerIds = [...new Set((data ?? []).map((row) => row.customer_id).filter((id): id is string => !!id))]
  const names = await customerNames(tenantId, customerIds)

  const rows: ReceiptRow[] = (data ?? []).map((row) => ({
    id: row.payment_id ?? '',
    fullNumber: row.full_number,
    paymentDate: row.payment_date,
    customerId: row.customer_id,
    customerName: row.customer_id ? (names[row.customer_id] ?? null) : null,
    method: row.method ?? 'other',
    reference: null,
    amount: Number(row.amount ?? 0),
    applied: Number(row.applied ?? 0),
    unapplied: Number(row.unapplied ?? 0),
    status: row.status ?? 'active',
  }))
  return { rows, total: count ?? 0, totals }
}

async function customerNames(tenantId: string, ids: string[]): Promise<Record<string, string>> {
  if (ids.length === 0) return {}
  const supabase = await createClient()
  const { data } = await supabase.from('customers').select('id, legal_name').eq('tenant_id', tenantId).in('id', ids)
  return Object.fromEntries((data ?? []).map((row) => [row.id, row.legal_name]))
}

// Un cobro con sus repartos (facturas a las que aplica).
export async function getReceipt(tenantId: string, id: string) {
  const supabase = await createClient()
  const { data: payment, error } = await supabase
    .from('payments')
    .select('id, full_number, payment_date, customer_id, method, reference, notes, amount, status, cancelled_at, cancel_reason, pdf_path')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (error) throw new Error(`No se pudo cargar el cobro: ${error.message}`)
  if (!payment) return null

  const { data: allocations, error: allocError } = await supabase
    .from('payment_allocations')
    .select('document_id, amount, documents(full_number, issue_date, total)')
    .eq('payment_id', id)
    .eq('tenant_id', tenantId)
  if (allocError) throw new Error(`No se pudo cargar el reparto: ${allocError.message}`)

  const customerName = payment.customer_id ? (await customerNames(tenantId, [payment.customer_id]))[payment.customer_id] ?? null : null
  const allocationRows = (allocations ?? []).map((row) => {
    const doc = Array.isArray(row.documents) ? row.documents[0] : row.documents
    return {
      documentId: row.document_id,
      amount: Number(row.amount),
      fullNumber: doc?.full_number ?? null,
      issueDate: doc?.issue_date ?? null,
      total: Number(doc?.total ?? 0),
    }
  })
  const applied = allocationRows.reduce((sum, row) => sum + row.amount, 0)
  return {
    ...payment,
    amount: Number(payment.amount),
    customerName,
    allocations: allocationRows,
    applied,
    unapplied: Math.round((Number(payment.amount) - applied) * 100) / 100,
  }
}

// Facturas de un cliente con saldo pendiente, por vencimiento y luego por emisión (orden de cobro).
export async function getCustomerOpenInvoices(tenantId: string, customerId: string): Promise<OpenInvoiceRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('document_balances')
    .select('document_id, full_number, issue_date, due_date, total, paid, balance, payment_status, customer_id, invoice_type')
    .eq('tenant_id', tenantId)
    .eq('customer_id', customerId)
    .gt('balance', 0)
    .order('due_date', { ascending: true, nullsFirst: false })
    .order('issue_date', { ascending: true })
  if (error) throw new Error(`No se pudieron cargar las facturas pendientes: ${error.message}`)
  return (data ?? []).map((row) => ({
    id: row.document_id ?? '',
    fullNumber: row.full_number,
    issueDate: row.issue_date,
    dueDate: row.due_date,
    total: Number(row.total ?? 0),
    paid: Number(row.paid ?? 0),
    balance: Number(row.balance ?? 0),
    paymentStatus: row.payment_status,
    customerId: row.customer_id,
    invoiceType: row.invoice_type,
  }))
}

// Saldo de una factura concreta (para "Registrar cobro" desde la factura).
export async function getInvoiceBalanceRow(tenantId: string, invoiceId: string): Promise<OpenInvoiceRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('document_balances')
    .select('document_id, full_number, issue_date, due_date, total, paid, balance, payment_status, customer_id, invoice_type')
    .eq('tenant_id', tenantId)
    .eq('document_id', invoiceId)
    .maybeSingle()
  if (error) throw new Error(`No se pudo cargar el saldo: ${error.message}`)
  if (!data) return null
  return {
    id: data.document_id ?? '',
    fullNumber: data.full_number,
    issueDate: data.issue_date,
    dueDate: data.due_date,
    total: Number(data.total ?? 0),
    paid: Number(data.paid ?? 0),
    balance: Number(data.balance ?? 0),
    paymentStatus: data.payment_status,
    customerId: data.customer_id,
    invoiceType: data.invoice_type,
  }
}

// Cobros que aplican a una factura (para el bloque de cobros de la factura).
export async function getInvoicePayments(tenantId: string, invoiceId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('payment_allocations')
    .select('amount, payments(id, full_number, payment_date, method, status)')
    .eq('tenant_id', tenantId)
    .eq('document_id', invoiceId)
  if (error) throw new Error(`No se pudieron cargar los cobros de la factura: ${error.message}`)
  return (data ?? []).map((row) => {
    const payment = Array.isArray(row.payments) ? row.payments[0] : row.payments
    return {
      id: payment?.id ?? '',
      fullNumber: payment?.full_number ?? null,
      paymentDate: payment?.payment_date ?? null,
      method: payment?.method ?? 'other',
      status: payment?.status ?? 'active',
      amount: Number(row.amount),
    }
  })
}

// Saldo a favor de un cliente: suma de lo no repartido de sus cobros activos.
export async function getCustomerCredit(tenantId: string, customerId: string): Promise<number> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('payment_summaries')
    .select('unapplied')
    .eq('tenant_id', tenantId)
    .eq('customer_id', customerId)
    .eq('status', 'active')
  if (error) throw new Error(`No se pudo calcular el saldo a favor: ${error.message}`)
  return Math.round((data ?? []).reduce((sum, row) => sum + Number(row.unapplied ?? 0), 0) * 100) / 100
}

// Importe vencido: suma de saldos con estado overdue (dashboard).
export async function getOverdueCollection(tenantId: string): Promise<number> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('document_balances')
    .select('balance')
    .eq('tenant_id', tenantId)
    .eq('payment_status', 'overdue')
  if (error) throw new Error(`No se pudo calcular lo vencido: ${error.message}`)
  return (data ?? []).reduce((sum, row) => sum + Number(row.balance ?? 0), 0)
}

// IDs de facturas con un estado de cobro (filtro de /facturas).
export async function documentIdsWithPaymentStatus(tenantId: string, status: string): Promise<string[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('document_balances')
    .select('document_id')
    .eq('tenant_id', tenantId)
    .eq('payment_status', status)
  if (error) throw new Error(`No se pudo filtrar por estado de cobro: ${error.message}`)
  return (data ?? []).map((row) => row.document_id ?? '').filter((id) => id !== '')
}
