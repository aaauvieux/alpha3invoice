// Filtros y paginación de proveedores. Funciones puras (sin acceso a base de datos).

export const SUPPLIER_PAGE_SIZE = 25

export const SUPPLIER_ESTADOS = ['activos', 'inactivos', 'todos'] as const
export type SupplierEstado = (typeof SUPPLIER_ESTADOS)[number]

export type SupplierFilters = { q: string; estado: SupplierEstado; page: number }

// Quita caracteres con significado en la sintaxis de filtros de PostgREST y comodines LIKE.
export function sanitizeSupplierSearch(raw: string | undefined): string {
  return (raw ?? '')
    .trim()
    .slice(0, 80)
    .replace(/[,()"\\%_*]/g, '')
    .trim()
}

// Expresión OR de búsqueda: nombre, NIF, email o ciudad. Null si no hay texto.
export function supplierSearchExpression(q: string): string | null {
  const clean = sanitizeSupplierSearch(q)
  if (clean === '') return null
  const term = `%${clean}%`
  return `legal_name.ilike.${term},nif.ilike.${term},email.ilike.${term},city.ilike.${term}`
}

export function parseSupplierEstado(raw: string | undefined): SupplierEstado {
  return (SUPPLIER_ESTADOS as readonly string[]).includes(raw ?? '') ? (raw as SupplierEstado) : 'activos'
}

export function parseSupplierPage(raw: string | undefined): number {
  const value = Number.parseInt(raw ?? '1', 10)
  return Number.isFinite(value) && value > 0 ? value : 1
}

