'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import * as z from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getActiveTenant } from '@/lib/tenant'
import { expenseCategorySchema, sameCategoryName } from './category-schema'
import { countExpensesUsingCategory } from './category-queries'

export type ExpenseCategoryState = { error?: string; fieldErrors?: Record<string, string[]>; success?: string } | null

const MEMBER_ERROR = 'Solo el propietario o un administrador puede cambiar las categorías de gastos.'
const DUPLICATE_ERROR = 'Ya existe una categoría con ese nombre.'
const GENERIC_ERROR = 'No se pudo guardar la categoría. Inténtalo de nuevo.'
const idSchema = z.uuid({ error: 'Categoría no válida.' })

// Solo propietario y administrador; RLS vuelve a comprobarlo en la base de datos.
async function requireManager(): Promise<{ tenantId: string } | { error: string }> {
  const active = await getActiveTenant()
  if (!active) redirect('/')
  if (active.role === 'member') return { error: MEMBER_ERROR }
  return { tenantId: active.tenant.id }
}

function revalidateCategories() {
  revalidatePath('/configuracion/gastos')
  // Las categorías aparecen en el listado, en la revisión y en el alta de gastos.
  revalidatePath('/gastos', 'layout')
}

// Comprueba duplicados entre las categorías del tenant (sin distinguir mayúsculas), excluyendo la propia.
async function nameTaken(tenantId: string, name: string, exceptId?: string): Promise<boolean> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('expense_categories').select('id, name').eq('tenant_id', tenantId)
  if (error) throw new Error(error.message)
  return (data ?? []).some((row) => row.id !== exceptId && sameCategoryName(row.name, name))
}

export async function createExpenseCategory(_prev: ExpenseCategoryState, formData: FormData): Promise<ExpenseCategoryState> {
  const parsed = expenseCategorySchema.safeParse({ name: String(formData.get('name') ?? '') })
  if (!parsed.success) return { fieldErrors: { name: parsed.error.issues.map((i) => i.message) } }

  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  if (await nameTaken(access.tenantId, parsed.data.name)) return { fieldErrors: { name: [DUPLICATE_ERROR] } }

  const supabase = await createClient()
  const { data: last } = await supabase
    .from('expense_categories')
    .select('position')
    .eq('tenant_id', access.tenantId)
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle()
  const { error } = await supabase
    .from('expense_categories')
    .insert({ tenant_id: access.tenantId, name: parsed.data.name, position: (last?.position ?? 0) + 1, active: true })
  if (error) return { error: error.code === '23505' ? DUPLICATE_ERROR : GENERIC_ERROR }

  revalidateCategories()
  return { success: 'Categoría creada.' }
}

export async function renameExpenseCategory(_prev: ExpenseCategoryState, formData: FormData): Promise<ExpenseCategoryState> {
  const id = idSchema.safeParse(formData.get('id'))
  if (!id.success) return { error: 'Categoría no válida.' }
  const parsed = expenseCategorySchema.safeParse({ name: String(formData.get('name') ?? '') })
  if (!parsed.success) return { fieldErrors: { name: parsed.error.issues.map((i) => i.message) } }

  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  if (await nameTaken(access.tenantId, parsed.data.name, id.data)) return { fieldErrors: { name: [DUPLICATE_ERROR] } }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('expense_categories')
    .update({ name: parsed.data.name, updated_at: new Date().toISOString() })
    .eq('id', id.data)
    .eq('tenant_id', access.tenantId)
    .select('id')
    .maybeSingle()
  if (error) return { error: error.code === '23505' ? DUPLICATE_ERROR : GENERIC_ERROR }
  if (!data) return { error: 'La categoría no existe o no tienes acceso.' }

  revalidateCategories()
  return { success: 'Nombre actualizado.' }
}

// Activa o desactiva. Una categoría inactiva deja de ofrecerse en los formularios, pero sigue en los gastos que la usan.
export async function toggleExpenseCategoryActive(_prev: ExpenseCategoryState, formData: FormData): Promise<ExpenseCategoryState> {
  const id = idSchema.safeParse(formData.get('id'))
  if (!id.success) return { error: 'Categoría no válida.' }

  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  const supabase = await createClient()
  const { data: current } = await supabase
    .from('expense_categories')
    .select('active')
    .eq('id', id.data)
    .eq('tenant_id', access.tenantId)
    .maybeSingle()
  if (!current) return { error: 'La categoría no existe o no tienes acceso.' }

  const { error } = await supabase
    .from('expense_categories')
    .update({ active: !current.active, updated_at: new Date().toISOString() })
    .eq('id', id.data)
    .eq('tenant_id', access.tenantId)
  if (error) return { error: GENERIC_ERROR }

  revalidateCategories()
  return { success: current.active ? 'Categoría desactivada.' : 'Categoría activada.' }
}

// Solo si ningún gasto la usa. Con gastos asociados hay que desactivarla.
export async function deleteExpenseCategory(_prev: ExpenseCategoryState, formData: FormData): Promise<ExpenseCategoryState> {
  const id = idSchema.safeParse(formData.get('id'))
  if (!id.success) return { error: 'Categoría no válida.' }

  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  if ((await countExpensesUsingCategory(access.tenantId, id.data)) > 0) {
    return { error: 'Tiene gastos asociados, desactívala en su lugar.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.from('expense_categories').delete().eq('id', id.data).eq('tenant_id', access.tenantId)
  if (error) {
    return { error: error.code === '23503' ? 'Tiene gastos asociados, desactívala en su lugar.' : 'No se pudo eliminar la categoría.' }
  }

  revalidateCategories()
  return { success: 'Categoría eliminada.' }
}
