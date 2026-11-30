import { describe, expect, it } from 'vitest'
import { buildSystemPrompt, EXPENSE_RESPONSE_SCHEMA } from './schema'

describe('EXPENSE_RESPONSE_SCHEMA', () => {
  it('usa tipos en mayúsculas y exige los campos clave', () => {
    expect(EXPENSE_RESPONSE_SCHEMA.type).toBe('OBJECT')
    expect(EXPENSE_RESPONSE_SCHEMA.required).toEqual(
      expect.arrayContaining(['supplier', 'invoice_number', 'issue_date', 'tax_lines', 'total', 'confidence'])
    )
    expect(EXPENSE_RESPONSE_SCHEMA.properties?.tax_lines.type).toBe('ARRAY')
  })
})

describe('buildSystemPrompt', () => {
  it('incluye las categorías del tenant y la instrucción de no inventar datos', () => {
    const prompt = buildSystemPrompt(['Material de oficina', 'Suministros'])
    expect(prompt).toContain('- Material de oficina')
    expect(prompt).toContain('- Suministros')
    expect(prompt).toContain('devuelve null')
  })

  it('sin categorías lo indica explícitamente', () => {
    expect(buildSystemPrompt([])).toContain('sin categorías definidas')
  })
})
