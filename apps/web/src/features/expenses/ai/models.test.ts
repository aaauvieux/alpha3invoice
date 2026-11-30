import { describe, expect, it } from 'vitest'
import { DEFAULT_PRIMARY_MODEL, resolveModelChain } from './models'

describe('resolveModelChain', () => {
  it('sin variables: primario por defecto y 2.5 Flash de respaldo', () => {
    expect(resolveModelChain(undefined, undefined)).toEqual(['gemini-2.5-flash'])
    expect(DEFAULT_PRIMARY_MODEL).toBe('gemini-2.5-flash')
  })

  it('primario de GEMINI_MODEL y respaldos en orden', () => {
    expect(resolveModelChain('gemini-3.8-flash', 'gemini-2.5-flash,gemini-2.5-flash-lite')).toEqual([
      'gemini-3.8-flash',
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
    ])
  })

  it('recorta espacios, quita vacíos y duplicados', () => {
    expect(resolveModelChain(' m1 ', ' m2 , , m2,m3 ,')).toEqual(['m1', 'm2', 'm3'])
  })

  it('quita el primario si aparece como respaldo', () => {
    expect(resolveModelChain('gemini-2.5-flash', undefined)).toEqual(['gemini-2.5-flash'])
    expect(resolveModelChain('m1', 'm1,m2')).toEqual(['m1', 'm2'])
  })

  it('variable de respaldos definida pero vacía: sin respaldos', () => {
    expect(resolveModelChain('m1', '')).toEqual(['m1'])
  })

  it('primario vacío usa el predeterminado', () => {
    expect(resolveModelChain('  ', undefined)).toEqual(['gemini-2.5-flash'])
  })
})
