'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import * as z from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getActiveTenant } from '@/lib/tenant'
import { categorySchema, fieldErrorsOf, productSchema, type ProductInput } from './schema'
import { getCategoryProductCount } from './queries'
import type { CategoryFormState, ProductFormState } from './state'

const idSchema = z.uuid({ error: 'Registro no válido.' })

const PRODUCT_FIELDS = [
  'name',
  'description',
  'unit',
  'unit_other',
  'unit_price',
  'vat_rate',
  'discount_pct',
  'category_id',
  'new_category_name',
  'supplier_id',
  'sku',
  'barcode',
  'min_stock',
  'active',
] as const

function readProductForm(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {}
  for (const field of PRODUCT_FIELDS) values[field] = String(formData.get(field) ?? '')
  return values
}

// tenant_id sólo sale de la sesión del servidor, nunca del formulario.
async function requireTenantId(): Promise<string> {
  const active = await getActiveTenant()
  if (!active) redirect('/')
  return active.tenant.id
}

function revalidateProducts(id?: string) {
  revalidatePath('/productos')
  revalidatePath('/productos/categorias')
  if (id) revalidatePath(`/productos/${id}`)
}

function toDbRow(input: Omit<ProductInput, 'new_category_name'>) {
  return {
    name: input.name,
    description: input.description,
    unit: input.unit,
    unit_price: input.unit_price,
    vat_rate: input.vat_rate,
    discount_pct: input.discount_pct,
    min_stock: input.min_stock,
    category_id: input.category_id,
    supplier_id: input.supplier_id,
    sku: input.sku,
    barcode: input.barcode,
    active: input.active,
  }
}

// Crea la categoría nueva (si la hay) y devuelve su id, o un error de campo.
type CategoryResolution =
  | { ok: true; categoryId: string | null }
  | { ok: false; field: 'new_category_name'; message: string }

async function resolveCategory(tenantId: string, input: ProductInput): Promise<CategoryResolution> {
  if (!input.new_category_name) return { ok: true, categoryId: input.category_id }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('product_categories')
    .insert({ tenant_id: tenantId, name: input.new_category_name })
    .select('id')
    .single()

  if (error || !data) {
    if (error?.code === '23505') {
      return { ok: false, field: 'new_category_name', message: 'Ya existe una categoría con ese nombre' }
    }
    return { ok: false, field: 'new_category_name', message: 'No se pudo crear la categoría.' }
  }
  return { ok: true, categoryId: data.id }
}

export async function createProduct(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const values = readProductForm(formData)
  const parsed = productSchema.safeParse(values)
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error), values }

  const tenantId = await requireTenantId()
  const category = await resolveCategory(tenantId, parsed.data)
  if (!category.ok) {
    return { fieldErrors: { [category.field]: [category.message] }, values }
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('products')
    .insert({ ...toDbRow({ ...parsed.data, category_id: category.categoryId }), tenant_id: tenantId })
    .select('id')
    .single()

  if (error || !data) {
    return { error: 'No se pudo guardar el producto. Inténtalo de nuevo.', values }
  }

  revalidateProducts(data.id)
  redirect(`/productos/${data.id}?flash=producto-creado`)
}

export async function updateProduct(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const values = readProductForm(formData)
  const idParsed = idSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'Producto no válido.', values }

  const parsed = productSchema.safeParse(values)
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error), values }

  const tenantId = await requireTenantId()
  const category = await resolveCategory(tenantId, parsed.data)
  if (!category.ok) {
    return { fieldErrors: { [category.field]: [category.message] }, values }
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('products')
    .update({ ...toDbRow({ ...parsed.data, category_id: category.categoryId }), updated_at: new Date().toISOString() })
    .eq('id', idParsed.data)
    .eq('tenant_id', tenantId)
    .select('id')
    .maybeSingle()

  if (error) {
    return { error: 'No se pudo guardar el producto. Inténtalo de nuevo.', values }
  }
  if (!data) return { error: 'El producto no existe o no tienes acceso.', values }

  revalidateProducts(data.id)
  redirect(`/productos/${data.id}?flash=producto-guardado`)
}

export async function toggleProductActive(formData: FormData) {
  const idParsed = idSchema.safeParse(formData.get('id'))
  if (!idParsed.success) redirect('/productos')

  const tenantId = await requireTenantId()
  const supabase = await createClient()

  const { data: current } = await supabase
    .from('products')
    .select('active')
    .eq('id', idParsed.data)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!current) redirect('/productos')

  const next = !current.active
  const { error } = await supabase
    .from('products')
    .update({ active: next, updated_at: new Date().toISOString() })
    .eq('id', idParsed.data)
    .eq('tenant_id', tenantId)
  if (error) redirect(`/productos/${idParsed.data}?flash=producto-estado-error`)

  revalidateProducts(idParsed.data)
  redirect(`/productos/${idParsed.data}?flash=producto-${next ? 'activado' : 'desactivado'}`)
}

// Eliminar un producto es seguro: document_lines.product_id es ON DELETE SET NULL.
export async function deleteProduct(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const idParsed = idSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'Producto no válido.' }

  const tenantId = await requireTenantId()
  const supabase = await createClient()
  const { error } = await supabase.from('products').delete().eq('id', idParsed.data).eq('tenant_id', tenantId)
  if (error) return { error: 'No se pudo eliminar el producto. Inténtalo de nuevo.' }

  revalidateProducts()
  redirect('/productos?flash=producto-eliminado')
}

// ---------- Categorías ----------

function readName(formData: FormData): Record<string, string> {
  return { name: String(formData.get('name') ?? '') }
}

export async function createCategory(_prev: CategoryFormState, formData: FormData): Promise<CategoryFormState> {
  const values = readName(formData)
  const parsed = categorySchema.safeParse(values)
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error), values }

  const tenantId = await requireTenantId()
  const supabase = await createClient()
  const { error } = await supabase.from('product_categories').insert({ tenant_id: tenantId, name: parsed.data.name })

  if (error) {
    if (error.code === '23505') {
      const message = 'Ya existe una categoría con ese nombre'
      return { error: message, fieldErrors: { name: [message] }, values }
    }
    return { error: 'No se pudo crear la categoría. Inténtalo de nuevo.', values }
  }

  revalidatePath('/productos/categorias')
  revalidatePath('/productos')
  return { success: `Categoría «${parsed.data.name}» creada.` }
}

export async function renameCategory(_prev: CategoryFormState, formData: FormData): Promise<CategoryFormState> {
  const idParsed = idSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'Categoría no válida.' }

  const values = readName(formData)
  const parsed = categorySchema.safeParse(values)
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error), values }

  const tenantId = await requireTenantId()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('product_categories')
    .update({ name: parsed.data.name, updated_at: new Date().toISOString() })
    .eq('id', idParsed.data)
    .eq('tenant_id', tenantId)
    .select('id')
    .maybeSingle()

  if (error) {
    if (error.code === '23505') {
      const message = 'Ya existe una categoría con ese nombre'
      return { error: message, fieldErrors: { name: [message] }, values }
    }
    return { error: 'No se pudo renombrar la categoría. Inténtalo de nuevo.', values }
  }
  if (!data) return { error: 'La categoría no existe o no tienes acceso.', values }

  revalidatePath('/productos/categorias')
  revalidatePath('/productos')
  return { success: 'Categoría renombrada.' }
}

export async function toggleCategoryActive(formData: FormData) {
  const idParsed = idSchema.safeParse(formData.get('id'))
  if (!idParsed.success) redirect('/productos/categorias')

  const tenantId = await requireTenantId()
  const supabase = await createClient()
  const { data: current } = await supabase
    .from('product_categories')
    .select('active')
    .eq('id', idParsed.data)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!current) redirect('/productos/categorias')

  await supabase
    .from('product_categories')
    .update({ active: !current.active, updated_at: new Date().toISOString() })
    .eq('id', idParsed.data)
    .eq('tenant_id', tenantId)

  revalidatePath('/productos/categorias')
  revalidatePath('/productos')
}

export async function deleteCategory(_prev: CategoryFormState, formData: FormData): Promise<CategoryFormState> {
  const idParsed = idSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'Categoría no válida.' }

  const tenantId = await requireTenantId()
  const linked = await getCategoryProductCount(tenantId, idParsed.data)
  if (linked > 0) {
    return { error: 'Tiene productos asociados; desactívala en su lugar.' }
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from('product_categories')
    .delete()
    .eq('id', idParsed.data)
    .eq('tenant_id', tenantId)
  if (error) return { error: 'No se pudo eliminar la categoría. Inténtalo de nuevo.' }

  revalidatePath('/productos/categorias')
  revalidatePath('/productos')
  return { success: 'Categoría eliminada.' }
}
