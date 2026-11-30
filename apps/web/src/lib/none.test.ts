import { describe, expect, it } from 'vitest'
import { NONE_VALUE, clearNoneFields, noneToNull } from './none'

describe('noneToNull', () => {
  it('vacío y centinela son null; el resto se conserva', () => {
    expect(noneToNull('')).toBeNull()
    expect(noneToNull(NONE_VALUE)).toBeNull()
    expect(noneToNull(null)).toBeNull()
    expect(noneToNull(undefined)).toBeNull()
    expect(noneToNull('30')).toBe('30')
    expect(noneToNull('0')).toBe('0')
  })
})

describe('clearNoneFields', () => {
  it('normaliza sólo los campos indicados y no muta el original', () => {
    const input = { unit: NONE_VALUE, category_id: 'abc', supplier_id: NONE_VALUE }
    const out = clearNoneFields(input, ['unit', 'supplier_id']) as Record<string, string>
    expect(out).toEqual({ unit: '', category_id: 'abc', supplier_id: '' })
    expect(input.unit).toBe(NONE_VALUE)
  })

  it('no toca valores que no son objetos', () => {
    expect(clearNoneFields(null, ['a'])).toBeNull()
    expect(clearNoneFields('x', ['a'])).toBe('x')
  })
})
