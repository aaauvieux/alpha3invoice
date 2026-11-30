import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/supabase/fetch-all'
import { DOCUMENTS_BUCKET } from '@/features/documents/pdf/image-loader'
import { belongsToTenant } from './attachment'
import { EXPENSE_PAGE_SIZE, EXPENSE_TAB_STATUS, expenseSearchExpression, type ExpenseFilters } from './search'

const ATTACHMENT_URL_SECONDS = 600

export type ExpenseListItem = {
  id: string
  invoice_number: string | null
  issue_date: string | null
  supplier_name: string | null
  total: number
  status: string
  source: string
  attachment_path: string | null
  category_name: string | null
}

// Filtros aplicados igual al listado paginado y a los totales.
// El select es literal (const) para que Supabase tipe las filas devueltas.
function expenseQuery<const S extends string>(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  filters: ExpenseFilters,
  select: S,
  options?: { count?: 'exact' }
) {
  let query = supabase.from('expenses').select(select, options).eq('tenant_id', tenantId)
  const status = EXPENSE_TAB_STATUS[filters.tab]
  if (status) query = query.eq('status', status)
  if (filters.categoria !== 'todas') query = query.eq('category_id', filters.categoria)
  if (filters.desde) query = query.gte('issue_date', filters.desde)
  if (filters.hasta) query = query.lte('issue_date', filters.hasta)
  const search = expenseSearchExpression(filters.q)
  if (search) query = query.or(search)
  return query
}

export async function listExpenses(tenantId: string, filters: ExpenseFilters) {
  const supabase = await createClient()
  const from = (filters.page - 1) * EXPENSE_PAGE_SIZE
  const to = from + EXPENSE_PAGE_SIZE - 1
  const { data, count, error } = await expenseQuery(
    supabase,
    tenantId,
    filters,
    'id, invoice_number, issue_date, supplier_name, total, status, source, attachment_path, expense_categories(name)',
    { count: 'exact' }
  )
    .order('issue_date', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .range(from, to)
  if (error) throw new Error(`No se pudieron cargar los gastos: ${error.message}`)

  const items: ExpenseListItem[] = (data ?? []).map((row) => ({
    id: row.id,
    invoice_number: row.invoice_number,
    issue_date: row.issue_date,
    supplier_name: row.supplier_name,
    total: Number(row.total),
    status: row.status,
    source: row.source,
    attachment_path: row.attachment_path,
    category_name: row.expense_categories?.name ?? null,
  }))
  return { items, total: count ?? 0 }
}

// Suma de importes del filtro actual (todas las páginas).
export async function sumExpenses(tenantId: string, filters: ExpenseFilters): Promise<{ count: number; total: number }> {
  const supabase = await createClient()
  const rows = await fetchAll<{ id: string; total: number }>((from, to) =>
    expenseQuery(supabase, tenantId, filters, 'id, total').order('id').range(from, to)
  )
  const cents = rows.reduce((acc, row) => acc + Math.round(Number(row.total) * 100), 0)
  return { count: rows.length, total: cents / 100 }
}

export async function countPendingExpenses(tenantId: string): Promise<number> {
  const supabase = await createClient()
  const { count, error } = await supabase
    .from('expenses')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .eq('status', 'pending_review')
  if (error) throw new Error(`No se pudieron contar los gastos pendientes: ${error.message}`)
  return count ?? 0
}

export type ExpenseCategory = { id: string; name: string; active: boolean }

export async function listExpenseCategories(tenantId: string, options: { activeOnly?: boolean } = {}): Promise<ExpenseCategory[]> {
  const supabase = await createClient()
  let query = supabase.from('expense_categories').select('id, name, active').eq('tenant_id', tenantId)
  if (options.activeOnly) query = query.eq('active', true)
  const { data, error } = await query.order('position', { ascending: true }).order('name', { ascending: true })
  if (error) throw new Error(`No se pudieron cargar las categorías: ${error.message}`)
  return data ?? []
}

export type SupplierOption = { id: string; legal_name: string; nif: string | null; active: boolean }

// Todos los proveedores: sirven para elegir en el formulario y para casar el NIF de la lectura IA.
export async function listSupplierOptions(tenantId: string): Promise<SupplierOption[]> {
  const supabase = await createClient()
  const rows = await fetchAll<SupplierOption>((from, to) =>
    supabase
      .from('suppliers')
      .select('id, legal_name, nif, active')
      .eq('tenant_id', tenantId)
      .order('legal_name', { ascending: true })
      .order('id')
      .range(from, to)
  )
  return rows
}

export async function getExpense(tenantId: string, id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.from('expenses').select('*').eq('id', id).eq('tenant_id', tenantId).maybeSingle()
  if (error) throw new Error(`No se pudo cargar el gasto: ${error.message}`)
  return data
}

export async function getExpenseTaxLines(tenantId: string, expenseId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('expense_tax_lines')
    .select('id, vat_rate, base, vat_amount, surcharge_rate, surcharge_amount')
    .eq('expense_id', expenseId)
    .eq('tenant_id', tenantId)
    .order('vat_rate', { ascending: true })
  if (error) throw new Error(`No se pudo cargar el desglose de IVA: ${error.message}`)
  return data ?? []
}

// Enlace firmado y temporal al original. Solo para rutas del propio tenant.
// Sin "download" el navegador muestra el fichero (PDF o imagen) en la pestaña.
async function signAttachment(tenantId: string, path: string, download?: string): Promise<string | null> {
  if (!belongsToTenant(path, tenantId)) return null
  const supabase = await createClient()
  const { data, error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(path, ATTACHMENT_URL_SECONDS, download ? { download } : undefined)
  if (error || !data) return null
  return data.signedUrl
}

// "Ver": el original inline, sin cabecera de descarga.
export function attachmentViewUrl(tenantId: string, path: string): Promise<string | null> {
  return signAttachment(tenantId, path)
}

// "Descargar": mismo original con el nombre de fichero (ya con extensión) en Content-Disposition.
export function attachmentDownloadUrl(tenantId: string, path: string, fileName: string): Promise<string | null> {
  return signAttachment(tenantId, path, fileName)
}
