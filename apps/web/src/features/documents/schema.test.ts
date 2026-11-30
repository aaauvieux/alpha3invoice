import { describe, expect, it } from 'vitest'
import { MAX_LINES, issueSchema, parseDraft, type DraftFields, type LineFields } from './schema'

const UUID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301'

const line = (over: Partial<LineFields> = {}): LineFields => ({
  id: null,
  product_id: null,
  description: 'Consultoría',
  quantity: '2',
  unit_price: '100',
  discount_pct: '0',
  vat_rate: '21',
  surcharge_rate: '0',
  ...over,
})

const draft = (over: Partial<DraftFields> = {}): DraftFields => ({
  id: null,
  customer_id: UUID,
  invoice_type: 'F1',
  operation_date: null,
  due_date: null,
  discount_pct: '0',
  irpf_rate: '0',
  notes: '',
  lines: [line()],
  ...over,
})

function errorsOf(input: DraftFields): Record<string, string[]> {
  const result = parseDraft(input)
  return result.ok ? {} : result.errors
}

describe('parseDraft: caso válido', () => {
  it('convierte los importes a números', () => {
    const result = parseDraft(draft({ lines: [line({ unit_price: '1.234,5', quantity: '1,5' })], irpf_rate: '15' }))
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.lines[0]).toMatchObject({ unit_price: 1234.5, quantity: 1.5, vat_rate: 21 })
      expect(result.data.irpf_rate).toBe(15)
      expect(result.data.notes).toBeNull()
    }
  })

  it('admite un borrador sin cliente ni líneas', () => {
    expect(parseDraft(draft({ customer_id: null, lines: [] })).ok).toBe(true)
  })
})

describe('parseDraft: líneas', () => {
  it('la cantidad debe ser mayor que cero', () => {
    expect(errorsOf(draft({ lines: [line({ quantity: '0' })] }))).toHaveProperty('lines.0.quantity')
  })

  it('máximo 3 decimales en la cantidad', () => {
    expect(errorsOf(draft({ lines: [line({ quantity: '1,2345' })] }))).toHaveProperty('lines.0.quantity')
  })

  it('máximo 4 decimales en el precio', () => {
    expect(errorsOf(draft({ lines: [line({ unit_price: '1,23456' })] }))).toHaveProperty('lines.0.unit_price')
  })

  it('el descuento de línea va de 0 a 100', () => {
    expect(errorsOf(draft({ lines: [line({ discount_pct: '101' })] }))).toHaveProperty('lines.0.discount_pct')
  })

  it('el descuento vacío equivale a cero', () => {
    const result = parseDraft(draft({ lines: [line({ discount_pct: '' })] }))
    expect(result.ok && result.data.lines[0]?.discount_pct).toBe(0)
  })

  it('la descripción es obligatoria', () => {
    expect(errorsOf(draft({ lines: [line({ description: '   ' })] }))).toHaveProperty('lines.0.description')
  })

  it('el IVA es obligatorio', () => {
    expect(errorsOf(draft({ lines: [line({ vat_rate: '' })] }))).toHaveProperty('lines.0.vat_rate')
  })

  it('señala la línea concreta que falla', () => {
    const errors = errorsOf(draft({ lines: [line(), line({ quantity: 'x' })] }))
    expect(Object.keys(errors)).toEqual(['lines.1.quantity'])
  })

  it(`rechaza más de ${MAX_LINES} líneas`, () => {
    const lines = Array.from({ length: MAX_LINES + 1 }, () => line())
    expect(errorsOf(draft({ lines }))).toHaveProperty('lines')
  })
})

describe('parseDraft: cabecera', () => {
  it('el descuento de cabecera va de 0 a 100', () => {
    expect(errorsOf(draft({ discount_pct: '150' }))).toHaveProperty('discount_pct')
  })

  it('el IRPF va de 0 a 100', () => {
    expect(errorsOf(draft({ irpf_rate: '-1' }))).toHaveProperty('irpf_rate')
  })

  it('el cliente debe ser un UUID o null', () => {
    expect(errorsOf(draft({ customer_id: 'no-uuid' }))).toHaveProperty('customer_id')
  })

  it('el tipo debe ser F1 o F2', () => {
    expect(parseDraft({ ...draft(), invoice_type: 'F9' }).ok).toBe(false)
  })

  it('fechas inválidas se rechazan', () => {
    expect(errorsOf(draft({ operation_date: '2026-13-01' }))).toHaveProperty('operation_date')
    expect(errorsOf(draft({ due_date: '01/02/2026' }))).toHaveProperty('due_date')
  })

  it('las notas tienen máximo 2000 caracteres', () => {
    expect(errorsOf(draft({ notes: 'x'.repeat(2001) }))).toHaveProperty('notes')
  })
})

describe('issueSchema', () => {
  it('acepta un id y una fecha válidos', () => {
    expect(issueSchema.safeParse({ id: UUID, issue_date: '2026-11-29' }).success).toBe(true)
  })

  it('rechaza una fecha vacía o mal formada', () => {
    expect(issueSchema.safeParse({ id: UUID, issue_date: '' }).success).toBe(false)
    expect(issueSchema.safeParse({ id: UUID, issue_date: '29-11-2026' }).success).toBe(false)
  })

  it('rechaza un id que no es UUID', () => {
    expect(issueSchema.safeParse({ id: 'abc', issue_date: '2026-11-29' }).success).toBe(false)
  })
})
