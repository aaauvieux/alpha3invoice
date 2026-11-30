import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { getAllCustomerBalances } from '../statements/queries'

export const PAGE_SIZE = 25

export const ESTADOS = ['activos', 'inactivos', 'todos'] as const
export type Estado = (typeof ESTADOS)[number]

export const ORDENES = ['nombre', 'saldo'] as const
export type Orden = (typeof ORDENES)[number]

export type CustomerFilters = {
  q: string
  estado: Estado
  page: number
  // Sólo clientes con saldo pendiente (> 0).
  conSaldo?: boolean
  orden?: Orden
}

export type CustomerListItem = {
  id: string
  legal_name: string
  nif: string | null
  city: string | null
  email: string | null
  phone: string | null
  active: boolean
  balance: number
  overdue: number
}

// Quita caracteres con significado en la sintaxis de filtros de PostgREST y comodines LIKE.
export function sanitizeSearch(raw: string | undefined): string {
  return (raw ?? '')
    .trim()
    .slice(0, 80)
    .replace(/[,()"\\%_*]/g, '')
    .trim()
}

export function parseEstado(raw: string | undefined): Estado {
  return ESTADOS.includes(raw as Estado) ? (raw as Estado) : 'activos'
}

export function parseOrden(raw: string | undefined): Orden {
  return ORDENES.includes(raw as Orden) ? (raw as Orden) : 'nombre'
}

export function parsePage(raw: string | undefined): number {
  const value = Number.parseInt(raw ?? '1', 10)
  return Number.isFinite(value) && value > 0 ? value : 1
}

const LIST_COLUMNS = 'id, legal_name, nif, city, email, phone, active'

type CustomerRow = Omit<CustomerListItem, 'balance' | 'overdue'>

function applyFilters<Q extends { eq: (c: string, v: string | boolean) => Q; or: (f: string) => Q }>(
  query: Q,
  tenantId: string,
  filters: CustomerFilters
): Q {
  let q = query.eq('tenant_id', tenantId)
  if (filters.estado === 'activos') q = q.eq('active', true)
  if (filters.estado === 'inactivos') q = q.eq('active', false)
  if (filters.q) {
    const term = `%${filters.q}%`
    q = q.or(`legal_name.ilike.${term},nif.ilike.${term},email.ilike.${term},city.ilike.${term}`)
  }
  return q
}

export async function listCustomers(tenantId: string, filters: CustomerFilters) {
  // Orden o filtro por saldo: los saldos viven en otra vista, así que se combinan en la aplicación.
  if (filters.orden === 'saldo' || filters.conSaldo) return listByBalance(tenantId, filters)

  const supabase = await createClient()
  const from = (filters.page - 1) * PAGE_SIZE
  const to = from + PAGE_SIZE - 1

  const { data, count, error } = await applyFilters(
    supabase.from('customers').select(LIST_COLUMNS, { count: 'exact' }),
    tenantId,
    filters
  )
    .order('legal_name', { ascending: true })
    .range(from, to)

  if (error) throw new Error(`No se pudieron cargar los clientes: ${error.message}`)
  const rows = (data ?? []) as CustomerRow[]
  const balances = await balancesFor(tenantId, rows.map((row) => row.id))
  return { items: rows.map((row) => withBalance(row, balances)), total: count ?? 0 }
}

// Todos los clientes que cumplen el filtro, ordenados por saldo (mayor primero) y luego por nombre.
async function listByBalance(tenantId: string, filters: CustomerFilters) {
  const supabase = await createClient()
  const rows: CustomerRow[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await applyFilters(supabase.from('customers').select(LIST_COLUMNS), tenantId, filters)
      .order('id', { ascending: true })
      .range(from, from + 999)
    if (error) throw new Error(`No se pudieron cargar los clientes: ${error.message}`)
    const chunk = (data ?? []) as CustomerRow[]
    rows.push(...chunk)
    if (chunk.length < 1000) break
  }

  const balances = await getAllCustomerBalances(tenantId)
  const items = rows
    .map((row) => withBalance(row, balances))
    .filter((item) => !filters.conSaldo || item.balance > 0)
    .sort((a, b) => b.balance - a.balance || a.legal_name.localeCompare(b.legal_name, 'es'))

  const start = (filters.page - 1) * PAGE_SIZE
  return { items: items.slice(start, start + PAGE_SIZE), total: items.length }
}

type BalanceMap = Map<string, { balance: number; overdue: number }>

function withBalance(row: CustomerRow, balances: BalanceMap): CustomerListItem {
  const found = balances.get(row.id)
  return { ...row, balance: found?.balance ?? 0, overdue: found?.overdue ?? 0 }
}

// Saldos sólo de los clientes de la página actual.
async function balancesFor(tenantId: string, ids: string[]): Promise<BalanceMap> {
  if (ids.length === 0) return new Map()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('customer_balances')
    .select('customer_id, balance, overdue')
    .eq('tenant_id', tenantId)
    .in('customer_id', ids)
  if (error) throw new Error(`No se pudieron cargar los saldos: ${error.message}`)
  return new Map(
    (data ?? [])
      .filter((row) => row.customer_id)
      .map((row) => [row.customer_id as string, { balance: Number(row.balance ?? 0), overdue: Number(row.overdue ?? 0) }])
  )
}

// Número de clientes del tenant sin filtros (para distinguir "sin clientes" de "sin resultados").
export async function countAllCustomers(tenantId: string): Promise<number> {
  const supabase = await createClient()
  const { count, error } = await supabase
    .from('customers')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)

  if (error) throw new Error(`No se pudieron contar los clientes: ${error.message}`)
  return count ?? 0
}

export async function getCustomer(tenantId: string, id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()

  if (error) throw new Error(`No se pudo cargar el cliente: ${error.message}`)
  return data
}
