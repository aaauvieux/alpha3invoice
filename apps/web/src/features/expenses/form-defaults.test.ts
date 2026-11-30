import { describe, expect, it } from 'vitest'
import { aiMetaFromJson, extractionFromJson, formDefaultsFromExpense, formDefaultsFromExtraction, numberText } from './form-defaults'
import { parseExtraction } from './ai/extraction'

describe('numberText', () => {
  it('usa coma decimal y deja vacío lo que no hay', () => {
    expect(numberText(121)).toBe('121')
    expect(numberText(12.5)).toBe('12,5')
    expect(numberText(null)).toBe('')
    expect(numberText(Number.NaN)).toBe('')
  })
})

describe('formDefaultsFromExpense', () => {
  it('convierte la fila y sus líneas a texto editable', () => {
    const defaults = formDefaultsFromExpense(
      {
        supplier_id: null,
        supplier_name: 'Papelería',
        supplier_nif: 'A58818501',
        invoice_number: 'F-1',
        issue_date: '2026-03-09',
        operation_date: null,
        due_date: null,
        description: null,
        category_id: null,
        irpf_rate: 0,
        irpf_amount: 0,
        total: 121,
        vat_deductible: false,
      },
      [{ id: 'l1', vat_rate: 21, base: 100, vat_amount: 21, surcharge_rate: 0, surcharge_amount: 0 }]
    )
    expect(defaults.total).toBe('121')
    expect(defaults.vatDeductible).toBe(false)
    expect(defaults.lines).toEqual([{ key: 'l1', vatRate: '21', base: '100', vatAmount: '21', surchargeRate: '0', surchargeAmount: '0' }])
  })
})

describe('formDefaultsFromExtraction', () => {
  it('prefiere las sugerencias del servidor (proveedor y categoría resueltos)', () => {
    const extraction = parseExtraction({
      supplier: { legal_name: 'Papelería', nif: 'A58818501' },
      invoice_number: 'F-1',
      issue_date: '2026-03-09',
      tax_lines: [{ vat_rate: 21, base: 100, vat_amount: 21 }],
      total: 121,
    })
    let key = 0
    const defaults = formDefaultsFromExtraction(extraction, { supplierId: 'sup-1', categoryId: null }, () => `k${++key}`)
    expect(defaults.supplierId).toBe('sup-1')
    expect(defaults.supplierNif).toBe('A58818501')
    expect(defaults.categoryId).toBe('')
    expect(defaults.lines.map((l) => l.key)).toEqual(['k1'])
  })
})

describe('aiMetaFromJson', () => {
  it('lee modelo, respaldo e intentos; null en lecturas anteriores', () => {
    expect(aiMetaFromJson({ model: 'gemini-2.5-flash', fallback: true, attempts: 4 })).toEqual({ model: 'gemini-2.5-flash', fallback: true, attempts: 4 })
    expect(aiMetaFromJson({ model: 'm' })).toEqual({ model: 'm', fallback: false, attempts: 1 })
    expect(aiMetaFromJson({ total: 1 })).toBeNull()
    expect(aiMetaFromJson(null)).toBeNull()
  })
})

describe('extractionFromJson', () => {
  it('acepta una lectura guardada y rechaza valores de otra forma', () => {
    const extraction = parseExtraction({ supplier: { legal_name: 'X' }, tax_lines: [], total: 1 })
    expect(extractionFromJson(JSON.parse(JSON.stringify(extraction)))).not.toBeNull()
    expect(extractionFromJson(null)).toBeNull()
    expect(extractionFromJson([])).toBeNull()
    expect(extractionFromJson({ total: 1 })).toBeNull()
  })
})
