import { OTHER_UNIT, UNIT_OPTIONS } from './schema'
import type { ProductRow } from './queries'

// Valores iniciales del formulario de alta.
export const PRODUCT_CREATE_DEFAULTS: Record<string, string> = {
  unit: UNIT_OPTIONS[0],
  vat_rate: '21',
  discount_pct: '0',
  active: 'on',
}

// Fila de app.products -> valores de texto del formulario.
export function toProductDefaults(row: ProductRow): Record<string, string> {
  const knownUnit = (UNIT_OPTIONS as readonly string[]).includes(row.unit ?? '')
  return {
    name: row.name,
    description: row.description ?? '',
    unit: knownUnit ? (row.unit ?? '') : row.unit ? OTHER_UNIT : '',
    unit_other: knownUnit ? '' : (row.unit ?? ''),
    unit_price: String(row.unit_price).replace('.', ','),
    vat_rate: String(row.vat_rate),
    discount_pct: String(row.discount_pct),
    category_id: row.category_id ?? '',
    supplier_id: row.supplier_id ?? '',
    sku: row.sku ?? '',
    barcode: row.barcode ?? '',
    min_stock: row.min_stock === null ? '' : String(row.min_stock).replace('.', ','),
    active: row.active ? 'on' : '',
  }
}
