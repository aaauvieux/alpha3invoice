import * as z from 'zod'
import { clearNoneFields } from '../../lib/none'
import { parseDecimal } from '../../lib/parse-decimal'

// Esquema compartido por cliente y servidor. No importar nada de servidor aquí.

export const UNIT_OPTIONS = ['ud', 'h', 'día', 'mes', 'kg', 'm', 'm²', 'servicio'] as const
export const OTHER_UNIT = '__otra__'
export const NEW_CATEGORY = '__nueva__'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const MAX_PRICE = 9_999_999_999 // numeric(14,4): hasta 10 dígitos enteros

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres.`)
    .optional()

const rawProductSchema = z.object({
  name: z
    .string({ error: 'Introduce el nombre del producto.' })
    .trim()
    .min(2, 'Debe tener al menos 2 caracteres.')
    .max(200, 'Máximo 200 caracteres.'),
  description: text(2000),
  unit: text(20),
  unit_other: text(30),
  unit_price: z.string().optional(),
  vat_rate: z.string().optional(),
  discount_pct: z.string().optional(),
  category_id: z.string().optional(),
  new_category_name: text(80),
  supplier_id: z.string().optional(),
  sku: text(60),
  barcode: text(14),
  min_stock: z.string().optional(),
  active: z.string().optional(),
})

const productCore = rawProductSchema
  .superRefine((data, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message })

    // Precio: obligatorio, >= 0, hasta 4 decimales.
    const price = parseDecimal(data.unit_price)
    if (!price.ok) {
      issue('unit_price', price.reason === 'empty' ? 'Introduce el precio.' : 'Formato de precio no válido.')
    } else if (price.decimals > 4) {
      issue('unit_price', 'Como máximo 4 decimales.')
    } else if (price.value > MAX_PRICE) {
      issue('unit_price', 'El precio es demasiado alto.')
    }

    // IVA: obligatorio, entre 0 y 100, hasta 2 decimales (numeric(5,2)).
    const vat = parseDecimal(data.vat_rate)
    if (!vat.ok) {
      issue('vat_rate', 'Selecciona un tipo de IVA.')
    } else if (vat.value > 100 || vat.decimals > 2) {
      issue('vat_rate', 'Tipo de IVA no válido.')
    }

    // Descuento: opcional, 0–100, hasta 2 decimales.
    const discount = parseDecimal(data.discount_pct)
    if (discount.ok && (discount.value > 100 || discount.decimals > 2)) {
      issue('discount_pct', 'El descuento debe estar entre 0 y 100.')
    } else if (!discount.ok && discount.reason === 'invalid') {
      issue('discount_pct', 'Formato de descuento no válido.')
    }

    // Stock mínimo: opcional, >= 0, hasta 3 decimales.
    const minStock = parseDecimal(data.min_stock)
    if (minStock.ok && minStock.decimals > 3) {
      issue('min_stock', 'Como máximo 3 decimales.')
    } else if (!minStock.ok && minStock.reason === 'invalid') {
      issue('min_stock', 'Formato no válido.')
    }

    if (data.unit === OTHER_UNIT && !data.unit_other) {
      issue('unit_other', 'Indica la unidad.')
    }

    if (data.category_id === NEW_CATEGORY && !data.new_category_name) {
      issue('new_category_name', 'Escribe el nombre de la categoría.')
    }
    if (data.category_id && data.category_id !== NEW_CATEGORY && !UUID.test(data.category_id)) {
      issue('category_id', 'Categoría no válida.')
    }
    if (data.supplier_id && !UUID.test(data.supplier_id)) {
      issue('supplier_id', 'Proveedor no válido.')
    }

    if (data.barcode && !/^\d{1,14}$/.test(data.barcode)) {
      issue('barcode', 'El código de barras sólo admite dígitos (máximo 14).')
    }
  })
  .transform((data) => {
    const price = parseDecimal(data.unit_price)
    const vat = parseDecimal(data.vat_rate)
    const discount = parseDecimal(data.discount_pct)
    const minStock = parseDecimal(data.min_stock)
    const isNewCategory = data.category_id === NEW_CATEGORY
    const unit = data.unit === OTHER_UNIT ? data.unit_other : data.unit

    return {
      name: data.name,
      description: data.description || null,
      unit: unit || null,
      unit_price: price.ok ? price.value : 0,
      vat_rate: vat.ok ? vat.value : 0,
      discount_pct: discount.ok ? discount.value : 0,
      min_stock: minStock.ok ? minStock.value : null,
      category_id: isNewCategory || !data.category_id ? null : data.category_id,
      new_category_name: isNewCategory ? (data.new_category_name ?? null) : null,
      supplier_id: data.supplier_id || null,
      sku: data.sku || null,
      barcode: data.barcode || null,
      active: data.active === 'on',
    }
  })

// Opciones vacías de los desplegables (unidad, categoría, proveedor) llegan como centinela.
export const productSchema = z.preprocess((input) => clearNoneFields(input, ['unit', 'category_id', 'supplier_id']), productCore)

export type ProductInput = z.output<typeof productSchema>

export const categorySchema = z.object({
  name: z
    .string({ error: 'Introduce un nombre.' })
    .trim()
    .min(2, 'Debe tener al menos 2 caracteres.')
    .max(80, 'Máximo 80 caracteres.'),
})

// Errores por campo para mostrar inline.
export function fieldErrorsOf(error: z.ZodError): Record<string, string[]> {
  const { fieldErrors } = z.flattenError(error)
  return Object.fromEntries(
    Object.entries(fieldErrors).map(([key, messages]) => [key, (messages ?? []) as string[]])
  )
}
