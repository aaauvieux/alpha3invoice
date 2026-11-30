import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/supabase/fetch-all'

export type ExpenseCategoryUsage = {
  id: string
  name: string
  active: boolean
  // Gastos que usan la categoría (todos los estados).
  expenseCount: number
}

// Categorías del tenant con el número de gastos que las usan.
export async function listExpenseCategoriesWithUsage(tenantId: string): Promise<ExpenseCategoryUsage[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('expense_categories')
    .select('id, name, active')
    .eq('tenant_id', tenantId)
    .order('position', { ascending: true })
    .order('name', { ascending: true })
  if (error) throw new Error(`No se pudieron cargar las categorías: ${error.message}`)

  const used = await fetchAll<{ category_id: string | null }>((from, to) =>
    supabase.from('expenses').select('category_id').eq('tenant_id', tenantId).not('category_id', 'is', null).order('id').range(from, to)
  )
  const counts = new Map<string, number>()
  for (const row of used) {
    if (row.category_id) counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1)
  }

  return (data ?? []).map((category) => ({
    id: category.id,
    name: category.name,
    active: category.active,
    expenseCount: counts.get(category.id) ?? 0,
  }))
}

// Gastos que usan una categoría concreta (para decidir si se puede borrar).
export async function countExpensesUsingCategory(tenantId: string, categoryId: string): Promise<number> {
  const supabase = await createClient()
  const { count, error } = await supabase
    .from('expenses')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .eq('category_id', categoryId)
  if (error) throw new Error(`No se pudo comprobar la categoría: ${error.message}`)
  return count ?? 0
}
