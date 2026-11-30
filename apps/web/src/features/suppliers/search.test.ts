import { describe, expect, it } from 'vitest'
import { parseSupplierEstado, parseSupplierPage, sanitizeSupplierSearch, supplierSearchExpression } from './search'

describe('filtros del listado de proveedores', () => {
  it('quita caracteres de sintaxis PostgREST y comodines', () => {
    expect(sanitizeSupplierSearch('  Acme, (SL) %_*"\ ')).toBe('Acme SL')
    expect(sanitizeSupplierSearch(undefined)).toBe('')
  })

  it('búsqueda en nombre, NIF, email y ciudad', () => {
    const expr = supplierSearchExpression('levante')
    expect(expr).toBe('legal_name.ilike.%levante%,nif.ilike.%levante%,email.ilike.%levante%,city.ilike.%levante%')
  })

  it('sin texto no hay expresión de búsqueda', () => {
    expect(supplierSearchExpression('   ')).toBeNull()
    expect(supplierSearchExpression('%%')).toBeNull()
  })

  it('estado: activos por defecto; valores no válidos se ignoran', () => {
    expect(parseSupplierEstado(undefined)).toBe('activos')
    expect(parseSupplierEstado('inactivos')).toBe('inactivos')
    expect(parseSupplierEstado('todos')).toBe('todos')
    expect(parseSupplierEstado('borrados')).toBe('activos')
  })

  it('página: entero positivo o 1', () => {
    expect(parseSupplierPage('3')).toBe(3)
    expect(parseSupplierPage('0')).toBe(1)
    expect(parseSupplierPage('x')).toBe(1)
  })
})
