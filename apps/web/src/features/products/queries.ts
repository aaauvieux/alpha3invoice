import 'server-only'
import { createClient } from '@/lib/supabase/server'

export const PAGE_SIZE = 25

export const ESTADOS = ['activos', 'inactivos', 'todos'] as const
export type Estado = (typeof ESTADOS)[number]

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type ProductFilters = {
  q: string
  categoria: string // '' = todas
  estado: Estado
  page: number
}

export type ProductListItem = {
  id: string
  name: string
  sku: string | null
  barcode: string | null
  description: string | null
  unit_price: number
  vat_rate: number
  active: boolean
  category: { name: string } | null
}

export type ProductRow = {
  id: string
  category_id: string | null
  supplier_id: string | null
  sku: string | null
  barcode: string | null
  name: string
  description: string | null
  unit: string | null
  unit_price: number
  vat_rate: number
  discount_pct: number
  min_stock: number | null
  image_path: string | null
  active: boolean
  created_at: string
  updated_at: string
  category: { name: string } | null
}

export type CategoryRow = {
  id: string
  name: string
  active: boolean
  productCount: number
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

export function parseCategoria(raw: string | undefined): string {
  return raw && UUID.test(raw) ? raw : ''
}

export async function listProducts(tenantId: string, filters: ProductFilters) {
  const supabase = await createClient()
  const from = (filters.page - 1) * PAGE_SIZE
  const to = from + PAGE_SIZE - 1

  let query = supabase
    .from('products')
    .select(
      'id, name, sku, barcode, description, unit_price, vat_rate, active, category:product_categories(name)',
      { count: 'exact' }
    )
    .eq('tenant_id', tenantId)

  if (filters.estado === 'activos') query = query.eq('active', true)
  if (filters.estado === 'inactivos') query = query.eq('active', false)
  if (filters.categoria) query = query.eq('category_id', filters.categoria)
  if (filters.q) {
    const term = `%${filters.q}%`
    query = query.or(`name.ilike.${term},sku.ilike.${term},barcode.ilike.${term},description.ilike.${term}`)
  }

  const { data, count, error } = await query.order('name', { ascending: true }).range(from, to)
  if (error) throw new Error(`No se pudieron cargar los productos: ${error.message}`)
  return { items: (data ?? []) as ProductListItem[], total: count ?? 0 }
}

export async function countAllProducts(tenantId: string): Promise<number> {
  const supabase = await createClient()
  const { count, error } = await supabase
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
  if (error) throw new Error(`No se pudieron contar los productos: ${error.message}`)
  return count ?? 0
}

export async function getProduct(tenantId: string, id: string): Promise<ProductRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('products')
    .select(
      'id, category_id, supplier_id, sku, barcode, name, description, unit, unit_price, vat_rate, discount_pct, min_stock, image_path, active, created_at, updated_at, category:product_categories(name)'
    )
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (error) throw new Error(`No se pudo cargar el producto: ${error.message}`)
  return (data as ProductRow | null) ?? null
}

// IVA activos, ordenados. La tabla tax_rates es global y de sólo lectura.
export async function listVatRates(): Promise<{ id: string; label: string; rate: number }[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tax_rates')
    .select('id, label, rate')
    .eq('kind', 'vat')
    .eq('active', true)
    .order('sort_order', { ascending: true })
  if (error) throw new Error(`No se pudieron cargar los tipos de IVA: ${error.message}`)
  return data ?? []
}

export async function listCategoriesForSelect(tenantId: string): Promise<{ id: string; name: string; active: boolean }[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('product_categories')
    .select('id, name, active')
    .eq('tenant_id', tenantId)
    .order('name', { ascending: true })
  if (error) throw new Error(`No se pudieron cargar las categorías: ${error.message}`)
  return data ?? []
}

export async function listSuppliersForSelect(tenantId: string): Promise<{ id: string; legal_name: string }[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('suppliers')
    .select('id, legal_name')
    .eq('tenant_id', tenantId)
    .eq('active', true)
    .order('legal_name', { ascending: true })
  if (error) throw new Error(`No se pudieron cargar los proveedores: ${error.message}`)
  return data ?? []
}

// Categorías con número de productos asociados (embebido por la FK products.category_id).
export async function listCategoriesWithCount(tenantId: string): Promise<CategoryRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('product_categories')
    .select('id, name, active, products(count)')
    .eq('tenant_id', tenantId)
    .order('name', { ascending: true })
  if (error) throw new Error(`No se pudieron cargar las categorías: ${error.message}`)

  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    active: row.active,
    productCount: row.products[0]?.count ?? 0,
  }))
}

export async function getCategoryProductCount(tenantId: string, categoryId: string): Promise<number> {
  const supabase = await createClient()
  const { count, error } = await supabase
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .eq('category_id', categoryId)
  if (error) throw new Error(`No se pudieron contar los productos: ${error.message}`)
  return count ?? 0
}
