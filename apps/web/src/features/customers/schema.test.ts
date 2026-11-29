import { describe, expect, it } from 'vitest'
import { customerSchema, fieldErrorsOf } from './schema'

const base = {
  legal_name: 'Acme Servicios SL',
  country_code: 'ES' as const,
}

function run(input: Record<string, string | undefined>) {
  return customerSchema.safeParse({ ...base, ...input })
}

function errorKeys(input: Record<string, string | undefined>): string[] {
  const result = run(input)
  if (result.success) return []
  return Object.keys(fieldErrorsOf(result.error))
}

describe('customerSchema: datos mínimos', () => {
  it('acepta un cliente sólo con razón social y país', () => {
    const result = run({})
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.country).toBe('España')
      expect(result.data.nif).toBeNull()
      expect(result.data.email).toBeNull()
    }
  })

  it('exige razón social de al menos 2 caracteres', () => {
    expect(errorKeys({ legal_name: ' A ' })).toEqual(['legal_name'])
  })

  it('limita la razón social a 200 caracteres', () => {
    expect(errorKeys({ legal_name: 'a'.repeat(201) })).toEqual(['legal_name'])
  })

  it('limita las notas a 2000 caracteres', () => {
    expect(errorKeys({ notes: 'x'.repeat(2001) })).toEqual(['notes'])
    expect(errorKeys({ notes: 'x'.repeat(2000) })).toEqual([])
  })
})

describe('customerSchema: NIF', () => {
  it('acepta un NIF español válido y lo normaliza', () => {
    const result = run({ nif: ' a58818501 ' })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.nif).toBe('A58818501')
  })

  it('rechaza un NIF español inválido', () => {
    expect(errorKeys({ nif: 'A58818502' })).toEqual(['nif'])
  })

  it('no valida el NIF de un cliente de otro país', () => {
    expect(errorKeys({ country_code: 'XX', country: 'Portugal', nif: '123456789' })).toEqual([])
  })
})

describe('customerSchema: país', () => {
  it('exige el nombre del país cuando es "Otro país"', () => {
    expect(errorKeys({ country_code: 'XX' })).toEqual(['country'])
  })

  it('guarda España cuando el código es ES, ignorando el texto libre', () => {
    const result = run({ country: 'Francia' })
    expect(result.success && result.data.country).toBe('España')
  })
})

describe('customerSchema: código postal', () => {
  it('exige 5 dígitos en España', () => {
    expect(errorKeys({ postal_code: '1234' })).toEqual(['postal_code'])
    expect(errorKeys({ postal_code: '1234a' })).toEqual(['postal_code'])
    expect(errorKeys({ postal_code: '28001' })).toEqual([])
  })

  it('no aplica la regla española a otros países', () => {
    expect(errorKeys({ country_code: 'XX', country: 'Portugal', postal_code: '1000-001' })).toEqual([])
  })
})

describe('customerSchema: email', () => {
  it('valida el formato y lo guarda en minúsculas', () => {
    const result = run({ email: ' Cliente@Ejemplo.ES ' })
    expect(result.success && result.data.email).toBe('cliente@ejemplo.es')
  })

  it('rechaza un email mal formado', () => {
    expect(errorKeys({ email: 'cliente@' })).toEqual(['email'])
  })
})

describe('customerSchema: teléfono', () => {
  it.each(['612 345 678', '+34 612345678', '+44 20 7946 0958'])('acepta %s', (phone) => {
    expect(errorKeys({ phone })).toEqual([])
  })

  it.each(['12345678', '+34 abc', '1234567890123456'])('rechaza %s', (phone) => {
    expect(errorKeys({ phone })).toEqual(['phone'])
  })
})

describe('customerSchema: IBAN', () => {
  it('normaliza un IBAN válido', () => {
    const result = run({ iban: 'es91 2100 0418 4502 0005 1332' })
    expect(result.success && result.data.iban).toBe('ES9121000418450200051332')
  })

  it('rechaza un IBAN con dígitos de control incorrectos', () => {
    expect(errorKeys({ iban: 'ES9121000418450200051333' })).toEqual(['iban'])
  })
})

describe('customerSchema: campos vacíos', () => {
  it('convierte textos vacíos en null', () => {
    const result = run({ city: '   ', address_line: '', notes: '' })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.city).toBeNull()
      expect(result.data.address_line).toBeNull()
      expect(result.data.notes).toBeNull()
    }
  })
})
