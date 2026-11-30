import { describe, expect, it } from 'vitest'
import { parseSupplierPaymentFilters, supplierPaymentListHref } from './search'

const SUPPLIER = '7f9c2b1e-3d4a-4c5b-8e6f-1a2b3c4d5e6f'

describe('parseSupplierPaymentFilters', () => {
  it('valores por defecto: todos los estados y página 1', () => {
    expect(parseSupplierPaymentFilters({})).toEqual({ desde: '', hasta: '', supplierId: '', method: '', status: 'todos', page: 1 })
  })

  it('descarta valores no válidos en vez de pasarlos a la consulta', () => {
    const filters = parseSupplierPaymentFilters({ desde: '2026-02-31', proveedor: "x' or 1=1", medio: 'bitcoin', estado: 'raro', page: '-2' })
    expect(filters).toEqual({ desde: '', hasta: '', supplierId: '', method: '', status: 'todos', page: 1 })
  })

  it('acepta un proveedor UUID y un medio conocido', () => {
    const filters = parseSupplierPaymentFilters({ proveedor: SUPPLIER, medio: 'transfer', estado: 'cancelled' })
    expect(filters.supplierId).toBe(SUPPLIER)
    expect(filters.method).toBe('transfer')
    expect(filters.status).toBe('cancelled')
  })
})

describe('supplierPaymentListHref', () => {
  it('conserva filtros y omite los valores por defecto', () => {
    const current = parseSupplierPaymentFilters({ medio: 'cash' })
    expect(supplierPaymentListHref(current)).toBe('/pagos?medio=cash')
    expect(supplierPaymentListHref(current, { page: 2 })).toBe('/pagos?medio=cash&page=2')
  })
})
