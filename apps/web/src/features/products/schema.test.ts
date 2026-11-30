import { describe, expect, it } from 'vitest'
import { NEW_CATEGORY, OTHER_UNIT, fieldErrorsOf, productSchema } from './schema'

const UUID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301'

const valid = {
  name: 'Consultoría mensual',
  unit_price: '1.234,56',
  vat_rate: '21',
  discount_pct: '',
}

function run(input: Partial<Record<string, string>>) {
  return productSchema.safeParse({ ...valid, ...input })
}

function errorKeys(input: Partial<Record<string, string>>): string[] {
  const result = run(input)
  return result.success ? [] : Object.keys(fieldErrorsOf(result.error))
}

describe('productSchema: obligatorios', () => {
  it('acepta un producto mínimo válido', () => {
    const result = run({})
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.unit_price).toBe(1234.56)
      expect(result.data.vat_rate).toBe(21)
      expect(result.data.discount_pct).toBe(0)
      expect(result.data.active).toBe(false)
    }
  })

  it('exige nombre de 2 a 200 caracteres', () => {
    expect(errorKeys({ name: 'A' })).toEqual(['name'])
    expect(errorKeys({ name: 'a'.repeat(201) })).toEqual(['name'])
  })

  it('exige precio', () => {
    expect(errorKeys({ unit_price: '' })).toEqual(['unit_price'])
  })

  it('rechaza precio con formato inválido o negativo', () => {
    expect(errorKeys({ unit_price: 'abc' })).toEqual(['unit_price'])
    expect(errorKeys({ unit_price: '-3' })).toEqual(['unit_price'])
  })

  it('admite hasta 4 decimales en el precio', () => {
    expect(errorKeys({ unit_price: '0,1234' })).toEqual([])
    expect(errorKeys({ unit_price: '0,12345' })).toEqual(['unit_price'])
  })
})

describe('productSchema: IVA y descuento', () => {
  it('exige un tipo de IVA entre 0 y 100', () => {
    expect(errorKeys({ vat_rate: '' })).toEqual(['vat_rate'])
    expect(errorKeys({ vat_rate: '101' })).toEqual(['vat_rate'])
    expect(errorKeys({ vat_rate: '0' })).toEqual([])
  })

  it('limita el descuento a 0–100', () => {
    expect(errorKeys({ discount_pct: '100' })).toEqual([])
    expect(errorKeys({ discount_pct: '100,5' })).toEqual(['discount_pct'])
    expect(errorKeys({ discount_pct: 'x' })).toEqual(['discount_pct'])
  })
})

describe('productSchema: código de barras y SKU', () => {
  it('admite sólo dígitos, hasta 14', () => {
    expect(errorKeys({ barcode: '8412345678901' })).toEqual([])
    expect(errorKeys({ barcode: '841234567890123' })).toEqual(['barcode'])
    expect(errorKeys({ barcode: '84-1234' })).toEqual(['barcode'])
  })

  it('guarda null cuando el SKU está vacío', () => {
    const result = run({ sku: '   ' })
    expect(result.success && result.data.sku).toBeNull()
  })
})

describe('productSchema: unidad', () => {
  it('usa la unidad del select', () => {
    const result = run({ unit: 'h' })
    expect(result.success && result.data.unit).toBe('h')
  })

  it('con "Otra" exige el texto y lo guarda', () => {
    expect(errorKeys({ unit: OTHER_UNIT, unit_other: '' })).toEqual(['unit_other'])
    const result = run({ unit: OTHER_UNIT, unit_other: 'paquete' })
    expect(result.success && result.data.unit).toBe('paquete')
  })
})

describe('productSchema: categoría y proveedor', () => {
  it('"Nueva categoría" exige nombre y deja category_id a null', () => {
    expect(errorKeys({ category_id: NEW_CATEGORY, new_category_name: '' })).toEqual(['new_category_name'])
    const result = run({ category_id: NEW_CATEGORY, new_category_name: 'Software' })
    expect(result.success && result.data.category_id).toBeNull()
    expect(result.success && result.data.new_category_name).toBe('Software')
  })

  it('acepta una categoría existente por UUID y rechaza otros valores', () => {
    const result = run({ category_id: UUID })
    expect(result.success && result.data.category_id).toBe(UUID)
    expect(errorKeys({ category_id: 'no-es-uuid' })).toEqual(['category_id'])
  })

  it('convierte proveedor vacío en null', () => {
    const result = run({ supplier_id: '' })
    expect(result.success && result.data.supplier_id).toBeNull()
  })
})

describe('productSchema: activo', () => {
  it('interpreta el checkbox "on" como activo', () => {
    const result = run({ active: 'on' })
    expect(result.success && result.data.active).toBe(true)
  })
})

describe('productSchema: opciones vacías (centinela)', () => {
  it('unidad, categoría y proveedor en "vacío" llegan como null', () => {
    const result = run({ unit: '__none__', category_id: '__none__', supplier_id: '__none__' })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.unit).toBeNull()
      expect(result.data.category_id).toBeNull()
      expect(result.data.supplier_id).toBeNull()
    }
  })

  it('un valor real se conserva', () => {
    const result = run({ unit: 'h', category_id: UUID, supplier_id: UUID })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.unit).toBe('h')
      expect(result.data.category_id).toBe(UUID)
      expect(result.data.supplier_id).toBe(UUID)
    }
  })

  it('el centinela no cuenta como unidad "Otra" sin texto', () => {
    expect(errorKeys({ unit: OTHER_UNIT, unit_other: '' })).toContain('unit_other')
    expect(errorKeys({ category_id: '__none__' })).toEqual([])
  })
})
