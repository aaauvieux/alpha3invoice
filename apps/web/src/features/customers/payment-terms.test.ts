import { describe, expect, it } from 'vitest'
import { termsFromForm, TERMS_CUSTOM } from './schema'
import { termsDefaults } from './form-defaults'

describe('termsFromForm', () => {
  it('vacío = usar las condiciones de la empresa', () => {
    expect(termsFromForm('', '')).toEqual({ ok: true, value: null })
  })

  it('acepta las opciones fijas, incluido contado (0)', () => {
    expect(termsFromForm('0', '')).toEqual({ ok: true, value: 0 })
    expect(termsFromForm('30', '')).toEqual({ ok: true, value: 30 })
    expect(termsFromForm('90', '')).toEqual({ ok: true, value: 90 })
  })

  it('personalizado: 0 a 365 días', () => {
    expect(termsFromForm(TERMS_CUSTOM, '120')).toEqual({ ok: true, value: 120 })
    expect(termsFromForm(TERMS_CUSTOM, '0')).toEqual({ ok: true, value: 0 })
    expect(termsFromForm(TERMS_CUSTOM, '365')).toEqual({ ok: true, value: 365 })
    expect(termsFromForm(TERMS_CUSTOM, '366').ok).toBe(false)
    expect(termsFromForm(TERMS_CUSTOM, '').ok).toBe(false)
    expect(termsFromForm(TERMS_CUSTOM, '-5').ok).toBe(false)
    expect(termsFromForm(TERMS_CUSTOM, '12.5').ok).toBe(false)
  })

  it('rechaza valores fuera de la lista', () => {
    expect(termsFromForm('7', '').ok).toBe(false)
    expect(termsFromForm('abc', '').ok).toBe(false)
  })
})

describe('termsDefaults', () => {
  it('null = empresa', () => {
    expect(termsDefaults(null)).toEqual({ payment_terms: '', payment_terms_custom: '' })
    expect(termsDefaults(undefined)).toEqual({ payment_terms: '', payment_terms_custom: '' })
  })

  it('opción fija se muestra en el desplegable', () => {
    expect(termsDefaults(60)).toEqual({ payment_terms: '60', payment_terms_custom: '' })
    expect(termsDefaults(0)).toEqual({ payment_terms: '0', payment_terms_custom: '' })
  })

  it('otros días pasan a personalizado', () => {
    expect(termsDefaults(120)).toEqual({ payment_terms: TERMS_CUSTOM, payment_terms_custom: '120' })
  })
})

describe('condiciones de pago con opción vacía (centinela)', () => {
  it('"Usar las de la empresa" como centinela equivale a vacío', () => {
    expect(termsFromForm('__none__', '')).toEqual({ ok: true, value: null })
  })
})
