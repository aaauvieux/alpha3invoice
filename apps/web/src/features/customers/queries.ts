import 'server-only'
import { createClient } from '@/lib/supabase/server'

export const PAGE_SIZE = 25

export const ESTADOS = ['activos', 'inactivos', 'todos'] as const
export type Estado = (typeof ESTADOS)[number]

export type CustomerFilters = {
  q: string
  estado: Estado
  page: number
}

export type CustomerListItem = {
  id: string
  legal_name: string
  nif: string | null
  city: string | null
  email: string | null
  phone: string | null
  active: boolean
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

export function parsePage(raw: string | undefined): number {
  const value = Number.parseInt(raw ?? '1', 10)
  return Number.isFinite(value) && value > 0 ? value : 1
}

export async function listCustomers(tenantId: string, filters: CustomerFilters) {
  const supabase = await createClient()
  const from = (filters.page - 1) * PAGE_SIZE
  const to = from + PAGE_SIZE - 1

  let query = supabase
    .from('customers')
    .select('id, legal_name, nif, city, email, phone, active', { count: 'exact' })
    .eq('tenant_id', tenantId)

  if (filters.estado === 'activos') query = query.eq('active', true)
  if (filters.estado === 'inactivos') query = query.eq('active', false)
  if (filters.q) {
    const term = `%${filters.q}%`
    query = query.or(
      `legal_name.ilike.${term},nif.ilike.${term},email.ilike.${term},city.ilike.${term}`
    )
  }

  const { data, count, error } = await query
    .order('legal_name', { ascending: true })
    .range(from, to)

  if (error) throw new Error(`No se pudieron cargar los clientes: ${error.message}`)
  return { items: (data ?? []) as CustomerListItem[], total: count ?? 0 }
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
