import { describe, expect, it } from 'vitest'
import { expenseCategorySchema, sameCategoryName } from './category-schema'

describe('expenseCategorySchema', () => {
  it('recorta espacios y acepta nombres válidos', () => {
    expect(expenseCategorySchema.parse({ name: '  Suministros  ' })).toEqual({ name: 'Suministros' })
  })

  it('rechaza nombres vacíos, demasiado cortos o demasiado largos', () => {
    expect(expenseCategorySchema.safeParse({ name: ' ' }).success).toBe(false)
    expect(expenseCategorySchema.safeParse({ name: 'A' }).success).toBe(false)
    expect(expenseCategorySchema.safeParse({ name: 'x'.repeat(61) }).success).toBe(false)
  })
})

describe('sameCategoryName', () => {
  it('ignora mayúsculas y espacios repetidos o sobrantes', () => {
    expect(sameCategoryName('Material  de Oficina', ' material de oficina ')).toBe(true)
    expect(sameCategoryName('Material', 'Materiales')).toBe(false)
  })
})
