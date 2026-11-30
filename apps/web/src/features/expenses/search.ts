// Filtros, pestañas y paginación del listado de gastos. Funciones puras (sin base de datos).
import * as z from 'zod'
import { isValidDateOnly } from '../../lib/dates'

export const EXPENSE_PAGE_SIZE = 25

export const EXPENSE_TABS = ['pendientes', 'confirmados', 'todos'] as const
export type ExpenseTab = (typeof EXPENSE_TABS)[number]

export const EXPENSE_TAB_STATUS: Record<ExpenseTab, string | null> = {
  pendientes: 'pending_review',
  confirmados: 'confirmed',
  todos: null,
}

export type ExpenseFilters = {
  tab: ExpenseTab
  q: string
  // 'todas' o el id de una categoría.
  categoria: string
  desde: string
  hasta: string
  page: number
}

// Quita caracteres con significado en PostgREST y comodines LIKE.
export function sanitizeExpenseSearch(raw: string | undefined): string {
  return (raw ?? '')
    .trim()
    .slice(0, 80)
    .replace(/[,()"\\%_*]/g, '')
    .trim()
}

// Expresión OR de búsqueda: proveedor o número de factura. Null si no hay texto.
export function expenseSearchExpression(q: string): string | null {
  const clean = sanitizeExpenseSearch(q)
  if (clean === '') return null
  const term = `%${clean}%`
  return `supplier_name.ilike.${term},invoice_number.ilike.${term}`
}

export function parseExpenseFilters(raw: Partial<Record<'tab' | 'q' | 'categoria' | 'desde' | 'hasta' | 'page', string | undefined>>): ExpenseFilters {
  const tab = (EXPENSE_TABS as readonly string[]).includes(raw.tab ?? '') ? (raw.tab as ExpenseTab) : 'pendientes'
  const categoria = z.uuid().safeParse(raw.categoria ?? '').success ? (raw.categoria as string) : 'todas'
  const date = (value: string | undefined) => (value && isValidDateOnly(value) ? value : '')
  const page = Number.parseInt(raw.page ?? '1', 10)
  return {
    tab,
    q: sanitizeExpenseSearch(raw.q),
    categoria,
    desde: date(raw.desde),
    hasta: date(raw.hasta),
    page: Number.isFinite(page) && page > 0 ? page : 1,
  }
}

// URL del listado conservando los filtros; los overrides cambian una parte (p. ej. la página).
export function expenseListHref(current: ExpenseFilters, overrides: Partial<ExpenseFilters> = {}): string {
  const next = { ...current, ...overrides }
  const params = new URLSearchParams()
  if (next.tab !== 'pendientes') params.set('tab', next.tab)
  if (next.q) params.set('q', next.q)
  if (next.categoria !== 'todas') params.set('categoria', next.categoria)
  if (next.desde) params.set('desde', next.desde)
  if (next.hasta) params.set('hasta', next.hasta)
  if (next.page > 1) params.set('page', String(next.page))
  const query = params.toString()
  return query ? `/gastos?${query}` : '/gastos'
}
