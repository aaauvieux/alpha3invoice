import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type { AgingRow } from './aging'
import type { StatementOverdueRow, StatementRpcRow } from './statement'

type PageResult<T> = { data: T[] | null; error: { message: string } | null }

// PostgREST devuelve como mucho 1000 filas por petición: se recorre todo el conjunto por páginas.
const PAGE = 1000

async function fetchAll<T>(load: (from: number, to: number) => PromiseLike<PageResult<T>>): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await load(from, from + PAGE - 1)
    if (error) throw new Error(`No se pudieron cargar los datos: ${error.message}`)
    const chunk = data ?? []
    out.push(...chunk)
    if (chunk.length < PAGE) break
  }
  return out
}

async function customerBelongsTo(tenantId: string, customerId: string): Promise<boolean> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('customers')
    .select('id')
    .eq('id', customerId)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (error) throw new Error(`No se pudo comprobar el cliente: ${error.message}`)
  return data !== null
}

// Movimientos del cliente en el periodo (la RPC ya los devuelve ordenados y con saldo acumulado).
export async function getStatementRows(
  tenantId: string,
  customerId: string,
  from: string | null,
  to: string | null
): Promise<StatementRpcRow[]> {
  if (!(await customerBelongsTo(tenantId, customerId))) return []
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('customer_statement', {
    p_customer: customerId,
    ...(from ? { p_from: from } : {}),
    ...(to ? { p_to: to } : {}),
  })
  if (error) throw new Error(`No se pudo generar el estado de cuenta: ${error.message}`)
  return data ?? []
}

export type CustomerBalanceTotals = { balance: number; overdue: number; unapplied: number }

export async function getCustomerBalanceTotals(tenantId: string, customerId: string): Promise<CustomerBalanceTotals> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('customer_balances')
    .select('balance, overdue, unapplied')
    .eq('tenant_id', tenantId)
    .eq('customer_id', customerId)
    .maybeSingle()
  if (error) throw new Error(`No se pudo cargar el saldo: ${error.message}`)
  return {
    balance: Number(data?.balance ?? 0),
    overdue: Number(data?.overdue ?? 0),
    unapplied: Number(data?.unapplied ?? 0),
  }
}

// Facturas vencidas del cliente (días de retraso > 0), las más antiguas primero.
export async function getCustomerOverdueRows(tenantId: string, customerId: string): Promise<StatementOverdueRow[]> {
  const supabase = await createClient()
  const rows = await fetchAll((from, to) =>
    supabase
        .from('receivables_open')
        .select('document_id, full_number, due_date, days_overdue, balance')
        .eq('tenant_id', tenantId)
        .eq('customer_id', customerId)
        .gt('days_overdue', 0)
        .order('days_overdue', { ascending: false })
        .order('document_id', { ascending: true })
        .range(from, to)
  )
  return rows.map((row) => ({
    number: row.full_number,
    dueDate: row.due_date,
    daysOverdue: Number(row.days_overdue ?? 0),
    pending: Number(row.balance ?? 0),
  }))
}

// Todas las facturas con saldo abierto del tenant (antigüedad, dashboard).
export async function getReceivables(tenantId: string): Promise<AgingRow[]> {
  const supabase = await createClient()
  const rows = await fetchAll((from, to) =>
    supabase
        .from('receivables_open')
        .select('document_id, customer_id, customer_name, full_number, issue_date, due_date, days_overdue, balance, bucket, is_legacy')
        .eq('tenant_id', tenantId)
        .order('document_id', { ascending: true })
        .range(from, to)
  )
  return rows.map((row) => ({
    documentId: row.document_id ?? '',
    customerId: row.customer_id ?? '',
    customerName: row.customer_name,
    fullNumber: row.full_number,
    issueDate: row.issue_date,
    dueDate: row.due_date,
    daysOverdue: Number(row.days_overdue ?? 0),
    balance: Number(row.balance ?? 0),
    bucket: row.bucket ?? 'current',
    isLegacy: row.is_legacy === true,
  }))
}

// Saldos de todos los clientes del tenant (listado de clientes: saldo, vencido y orden por saldo).
export async function getAllCustomerBalances(tenantId: string): Promise<Map<string, { balance: number; overdue: number }>> {
  const supabase = await createClient()
  const rows = await fetchAll((from, to) =>
    supabase
        .from('customer_balances')
        .select('customer_id, balance, overdue')
        .eq('tenant_id', tenantId)
        .order('customer_id', { ascending: true })
        .range(from, to)
  )
  return new Map(
    rows
      .filter((row) => row.customer_id)
      .map((row) => [row.customer_id as string, { balance: Number(row.balance ?? 0), overdue: Number(row.overdue ?? 0) }])
  )
}
