import { describe, expect, it } from 'vitest'
import { expenseListHref, expenseSearchExpression, parseExpenseFilters, sanitizeExpenseSearch } from './search'

describe('parseExpenseFilters', () => {
  it('valores por defecto: pendientes de revisar, página 1', () => {
    expect(parseExpenseFilters({})).toEqual({ tab: 'pendientes', q: '', categoria: 'todas', desde: '', hasta: '', page: 1 })
  })

  it('pestaña desconocida vuelve a la predeterminada; categoría no UUID se ignora', () => {
    const filters = parseExpenseFilters({ tab: 'otra', categoria: "x' or 1=1" })
    expect(filters.tab).toBe('pendientes')
    expect(filters.categoria).toBe('todas')
  })

  it('fechas inválidas se descartan; página no válida vuelve a 1', () => {
    const filters = parseExpenseFilters({ desde: '2026-02-31', hasta: '2026-03-31', page: '-4' })
    expect(filters.desde).toBe('')
    expect(filters.hasta).toBe('2026-03-31')
    expect(filters.page).toBe(1)
  })
})

describe('búsqueda', () => {
  it('quita caracteres de sintaxis PostgREST y comodines', () => {
    expect(sanitizeExpenseSearch(' a,b(c)%_ ')).toBe('abc')
  })

  it('sin texto no hay expresión; con texto busca proveedor o número', () => {
    expect(expenseSearchExpression('  ')).toBeNull()
    expect(expenseSearchExpression('levante')).toBe('supplier_name.ilike.%levante%,invoice_number.ilike.%levante%')
  })
})

describe('expenseListHref', () => {
  it('omite los valores por defecto y conserva el resto', () => {
    const current = parseExpenseFilters({})
    expect(expenseListHref(current)).toBe('/gastos')
    expect(expenseListHref(current, { tab: 'confirmados', page: 1 })).toBe('/gastos?tab=confirmados')
    expect(expenseListHref({ ...current, q: 'abc' }, { page: 3 })).toBe('/gastos?q=abc&page=3')
  })
})
