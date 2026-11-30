import { describe, expect, it } from 'vitest'
import { confirmProblems, expenseSchema, type ExpenseInput } from './schema'

const VALID_UUID = '7f9c2b1e-3d4a-4c5b-8e6f-1a2b3c4d5e6f'

function form(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    supplier_id: '__none__',
    supplier_name: 'Papelería Levante SL',
    supplier_nif: 'a58818501',
    invoice_number: 'F-2026/001',
    issue_date: '2026-03-09',
    operation_date: '',
    due_date: '',
    description: 'Material',
    category_id: '__none__',
    irpf_rate: '',
    irpf_amount: '',
    total: '121,00',
    vat_deductible: 'on',
    tax_lines: JSON.stringify([{ vat_rate: '21', base: '100', vat_amount: '21', surcharge_rate: '', surcharge_amount: '' }]),
    ...overrides,
  }
}

function parsed(overrides: Record<string, string> = {}) {
  const result = expenseSchema.safeParse(form(overrides))
  if (!result.success) throw new Error(result.error.issues.map((i) => i.message).join(' | '))
  return result.data
}

describe('expenseSchema: lectura del formulario', () => {
  it('normaliza el formulario completo a números y null', () => {
    const data = parsed()
    expect(data.supplierId).toBeNull()
    expect(data.supplierNif).toBe('A58818501')
    expect(data.total).toBe(121)
    expect(data.irpfAmount).toBe(0)
    expect(data.vatDeductible).toBe(true)
    expect(data.lines).toEqual([{ vatRate: 21, base: 100, vatAmount: 21, surchargeRate: 0, surchargeAmount: 0 }])
  })

  it('acepta un proveedor de la lista y una categoría', () => {
    const data = parsed({ supplier_id: VALID_UUID, category_id: VALID_UUID })
    expect(data.supplierId).toBe(VALID_UUID)
    expect(data.categoryId).toBe(VALID_UUID)
  })

  it('total vacío es válido en borrador (null)', () => {
    expect(parsed({ total: '' }).total).toBeNull()
  })

  it('rechaza un NIF no válido, una fecha imposible y un importe mal escrito', () => {
    expect(expenseSchema.safeParse(form({ supplier_nif: 'B12345679' })).success).toBe(false)
    expect(expenseSchema.safeParse(form({ issue_date: '2026-02-31' })).success).toBe(false)
    expect(expenseSchema.safeParse(form({ total: '12,3,4' })).success).toBe(false)
  })

  it('rechaza líneas de IVA incompletas o JSON roto', () => {
    const incomplete = JSON.stringify([{ vat_rate: '21', base: '', vat_amount: '21', surcharge_rate: '', surcharge_amount: '' }])
    expect(expenseSchema.safeParse(form({ tax_lines: incomplete })).success).toBe(false)
    expect(expenseSchema.safeParse(form({ tax_lines: '{roto' })).success).toBe(false)
  })

  it('rechaza un identificador que no es UUID', () => {
    expect(expenseSchema.safeParse(form({ supplier_id: 'abc' })).success).toBe(false)
  })
})

describe('confirmProblems', () => {
  const base: ExpenseInput = {
    supplierId: VALID_UUID,
    supplierName: 'Papelería Levante SL',
    supplierNif: 'A58818501',
    invoiceNumber: 'F-1',
    issueDate: '2026-03-09',
    operationDate: null,
    dueDate: null,
    description: null,
    categoryId: null,
    irpfRate: 0,
    irpfAmount: 0,
    total: 121,
    vatDeductible: true,
    lines: [{ vatRate: 21, base: 100, vatAmount: 21, surchargeRate: 0, surchargeAmount: 0 }],
  }

  it('sin problemas cuando todo está completo y cuadra', () => {
    expect(confirmProblems(base)).toEqual([])
  })

  it('el total debe cuadrar con las líneas menos la retención', () => {
    expect(confirmProblems({ ...base, total: 106, irpfAmount: 15 })).toEqual([])
    expect(confirmProblems({ ...base, total: 130 }).some((p) => p.includes('no cuadra'))).toBe(true)
  })

  it('pide proveedor, número, fecha, líneas y total', () => {
    const problems = confirmProblems({
      ...base,
      supplierId: null,
      supplierName: null,
      supplierNif: null,
      invoiceNumber: null,
      issueDate: null,
      lines: [],
      total: null,
    })
    expect(problems).toEqual(
      expect.arrayContaining([
        'Indica el proveedor.',
        'Indica el número de factura.',
        'Indica la fecha de emisión.',
        'Añade al menos una línea de IVA.',
        'Indica el total.',
      ])
    )
  })

  it('un NIF con formato no válido impide confirmar', () => {
    expect(confirmProblems({ ...base, supplierNif: 'B12345679' })).toContain('El NIF del proveedor no es válido.')
  })
})
