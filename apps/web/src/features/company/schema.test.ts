import { describe, expect, it } from 'vitest'
import { companySchemaFor } from './schema'

const base = {
  legal_name: 'Acme Servicios SL',
  trade_name: '',
  nif: '12345678Z',
  entity_type: 'empresa',
  default_irpf_rate: '',
  address_line: '',
  postal_code: '',
  city: '',
  province: '',
  country: 'España',
  phone: '',
  email: '',
}

const schema = companySchemaFor('ES')

describe('retención IRPF por defecto de la empresa', () => {
  it('"Sin retención" (centinela) es válido y guarda 0 en profesional', () => {
    const result = schema.safeParse({ ...base, entity_type: 'profesional', default_irpf_rate: '__none__' })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.default_irpf_rate).toBe(0)
  })

  it('profesional con tasa elegida la guarda', () => {
    const result = schema.safeParse({ ...base, entity_type: 'profesional', default_irpf_rate: '15' })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.default_irpf_rate).toBe(15)
  })

  it('empresa ignora la retención y guarda 0', () => {
    const result = schema.safeParse({ ...base, default_irpf_rate: '15' })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.default_irpf_rate).toBe(0)
  })

  it('una tasa no numérica o fuera de rango es error', () => {
    const text = schema.safeParse({ ...base, entity_type: 'profesional', default_irpf_rate: 'abc' })
    expect(text.success).toBe(false)
    const high = schema.safeParse({ ...base, entity_type: 'profesional', default_irpf_rate: '150' })
    expect(high.success).toBe(false)
  })
})
