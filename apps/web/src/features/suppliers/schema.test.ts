import { describe, expect, it } from 'vitest'
import { isAcceptableSupplierNif, supplierSchema, supplierTermsOf } from './schema'

const base = {
  legal_name: 'Papelería Levante SL',
  nif: '12345678Z',
  country_code: 'ES',
  country: '',
  address_line: '',
  city: '',
  postal_code: '',
  province: '',
  email: '',
  phone: '',
  iban: '',
  payment_terms: '',
  payment_terms_custom: '',
  notes: '',
}

const run = (input: Partial<Record<string, string>>) => supplierSchema.safeParse({ ...base, ...input })

describe('NIF/CIF de proveedor', () => {
  it('español: NIF válido, otros formatos no', () => {
    expect(isAcceptableSupplierNif('12345678Z', 'ES')).toBe(true)
    expect(isAcceptableSupplierNif('12345678A', 'ES')).toBe(false)
    expect(isAcceptableSupplierNif('FR12345678901', 'ES')).toBe(false)
  })

  it('otro país: acepta IVA intracomunitario', () => {
    expect(isAcceptableSupplierNif('FR12345678901', 'XX')).toBe(true)
    expect(isAcceptableSupplierNif('de 123456789', 'XX')).toBe(true)
    expect(isAcceptableSupplierNif('!!!', 'XX')).toBe(false)
  })

  it('el esquema rechaza un NIF español incorrecto y acepta un IVA de la UE para otro país', () => {
    expect(run({ nif: '12345678A' }).success).toBe(false)
    const eu = run({ country_code: 'XX', country: 'Francia', nif: 'FR12345678901' })
    expect(eu.success).toBe(true)
    if (eu.success) expect(eu.data.nif).toBe('FR12345678901')
  })

  it('sin NIF es válido (se puede completar después)', () => {
    const result = run({ nif: '' })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.nif).toBeNull()
  })
})

describe('IBAN del proveedor', () => {
  it('IBAN válido se guarda sin espacios', () => {
    const result = run({ iban: 'ES91 2100 0418 4502 0005 1332' })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.iban).toBe('ES9121000418450200051332')
  })

  it('IBAN con dígitos de control incorrectos es error', () => {
    expect(run({ iban: 'ES9121000418450200051333' }).success).toBe(false)
  })
})

describe('condiciones de pago del proveedor', () => {
  it('"Contado" (vacío) y 0 se guardan como null', () => {
    expect(supplierTermsOf('', '')).toEqual({ ok: true, value: null })
    expect(supplierTermsOf('0', '')).toEqual({ ok: true, value: null })
    expect(supplierTermsOf('__none__', '')).toEqual({ ok: true, value: null })
  })

  it('días fijos y personalizados', () => {
    expect(supplierTermsOf('30', '')).toEqual({ ok: true, value: 30 })
    expect(supplierTermsOf('custom', '120')).toEqual({ ok: true, value: 120 })
  })

  it('personalizado fuera de 0–365 es error de campo', () => {
    const result = run({ payment_terms: 'custom', payment_terms_custom: '400' })
    expect(result.success).toBe(false)
    if (!result.success) expect(result.error.issues[0]?.path).toEqual(['payment_terms_custom'])
  })

  it('el valor centinela de "Contado" llega como null al guardar', () => {
    const result = run({ payment_terms: '__none__' })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.payment_terms_days).toBeNull()
  })
})

describe('datos del proveedor', () => {
  it('extranjero exige nombre del país', () => {
    expect(run({ country_code: 'XX', country: '' }).success).toBe(false)
  })

  it('código postal español de 5 dígitos', () => {
    expect(run({ postal_code: '1234' }).success).toBe(false)
    expect(run({ postal_code: '28001' }).success).toBe(true)
  })

  it('email en minúsculas y razón social obligatoria', () => {
    const result = run({ email: 'Compras@Levante.es' })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.email).toBe('compras@levante.es')
    expect(run({ legal_name: 'A' }).success).toBe(false)
  })
})
