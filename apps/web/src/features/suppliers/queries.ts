import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { SUPPLIER_PAGE_SIZE, supplierSearchExpression, type SupplierFilters } from './search'

export type SupplierListItem = {
  id: string
  legal_name: string
  nif: string | null
  city: string | null
  email: string | null
  phone: string | null
  active: boolean
}

export async function listSuppliers(tenantId: string, filters: SupplierFilters) {
  const supabase = await createClient()
  const from = (filters.page - 1) * SUPPLIER_PAGE_SIZE
  const to = from + SUPPLIER_PAGE_SIZE - 1

  let query = supabase
    .from('suppliers')
    .select('id, legal_name, nif, city, email, phone, active', { count: 'exact' })
    .eq('tenant_id', tenantId)
  if (filters.estado === 'activos') query = query.eq('active', true)
  if (filters.estado === 'inactivos') query = query.eq('active', false)
  const search = supplierSearchExpression(filters.q)
  if (search) query = query.or(search)

  const { data, count, error } = await query.order('legal_name', { ascending: true }).range(from, to)
  if (error) throw new Error(`No se pudieron cargar los proveedores: ${error.message}`)
  return { items: (data ?? []) as SupplierListItem[], total: count ?? 0 }
}

// Número de proveedores del tenant sin filtros (distingue "sin proveedores" de "sin resultados").
export async function countAllSuppliers(tenantId: string): Promise<number> {
  const supabase = await createClient()
  const { count, error } = await supabase.from('suppliers').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId)
  if (error) throw new Error(`No se pudieron contar los proveedores: ${error.message}`)
  return count ?? 0
}

export async function getSupplier(tenantId: string, id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.from('suppliers').select('*').eq('id', id).eq('tenant_id', tenantId).maybeSingle()
  if (error) throw new Error(`No se pudo cargar el proveedor: ${error.message}`)
  return data
}
