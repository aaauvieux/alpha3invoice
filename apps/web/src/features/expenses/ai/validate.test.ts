import { describe, expect, it } from 'vitest'
import { matchSupplierByNif, normalizeNif } from './match'
import type { Extraction } from './extraction'
import { validateExtraction } from './validate'

function extraction(partial: Partial<Extraction> = {}): Extraction {
  return {
    supplier: { legalName: 'Papelería Levante SL', nif: 'A58818501', address: null, postalCode: null, city: null, country: null },
    invoiceNumber: 'F-1',
    issueDate: '2026-03-09',
    operationDate: null,
    dueDate: null,
    currency: 'EUR',
    description: 'Material',
    taxLines: [{ vatRate: 21, base: 100, vatAmount: 21, surchargeRate: null, surchargeAmount: null }],
    irpfRate: null,
    irpfAmount: null,
    total: 121,
    suggestedCategory: null,
    isSimplified: false,
    confidence: { total: 0.95, invoiceNumber: 0.9, issueDate: 0.9, supplier: 0.9, taxLines: 0.9 },
    ...partial,
  }
}

describe('validateExtraction: todo cuadra', () => {
  it('sin incidencias cuando sumas, IVA y confianza están bien', () => {
    expect(validateExtraction(extraction())).toEqual({ warnings: [], fields: [] })
  })

  it('el total cuadra restando la retención', () => {
    const e = extraction({ taxLines: [{ vatRate: 21, base: 100, vatAmount: 21, surchargeRate: null, surchargeAmount: null }], irpfAmount: 15, total: 106 })
    expect(validateExtraction(e).warnings).toEqual([])
  })

  it('tolerancia de 0,02 en redondeos', () => {
    const e = extraction({ taxLines: [{ vatRate: 21, base: 10.01, vatAmount: 2.1, surchargeRate: null, surchargeAmount: null }], total: 12.11 })
    expect(validateExtraction(e).warnings).toEqual([])
  })
})

describe('validateExtraction: incidencias', () => {
  it('el total no cuadra con las líneas (campo total y desglose)', () => {
    const review = validateExtraction(extraction({ total: 130 }))
    expect(review.warnings.some((w) => w.includes('no cuadra'))).toBe(true)
    expect(review.fields).toContain('total')
  })

  it('cuota de IVA que no coincide con base × tipo, por línea', () => {
    const review = validateExtraction(extraction({ taxLines: [{ vatRate: 21, base: 100, vatAmount: 15, surchargeRate: null, surchargeAmount: null }], total: 115 }))
    expect(review.warnings.some((w) => w.startsWith('Línea 1') && w.includes('IVA'))).toBe(true)
    expect(review.fields).toContain('taxLines')
  })

  it('cuota de recargo que no coincide', () => {
    const review = validateExtraction(extraction({ taxLines: [{ vatRate: 21, base: 100, vatAmount: 21, surchargeRate: 5.2, surchargeAmount: 1 }], total: 127 }))
    expect(review.warnings.some((w) => w.includes('recargo'))).toBe(true)
  })

  it('faltan total, número, fecha o líneas', () => {
    const review = validateExtraction(extraction({ total: null, invoiceNumber: null, issueDate: null, taxLines: [] }))
    expect(review.fields).toEqual(expect.arrayContaining(['total', 'invoiceNumber', 'issueDate', 'taxLines']))
  })

  it('confianza baja (< 0,7) señala el campo; confianza null no', () => {
    const low = validateExtraction(extraction({ confidence: { invoiceNumber: 0.4 } }))
    expect(low.warnings).toContain('Confianza baja en el número de factura.')
    expect(low.fields).toContain('invoiceNumber')
    expect(validateExtraction(extraction({ confidence: { invoiceNumber: null } })).warnings).toEqual([])
  })

  it('NIF no válido se avisa; un IVA intracomunitario es válido', () => {
    const bad = validateExtraction(extraction({ supplier: { legalName: 'X', nif: 'A58818502', address: null, postalCode: null, city: null, country: null } }))
    expect(bad.fields).toContain('supplier')
    const eu = validateExtraction(extraction({ supplier: { legalName: 'X', nif: 'FR12345678901', address: null, postalCode: null, city: null, country: null } }))
    expect(eu.warnings).toEqual([])
  })

  it('factura en otra moneda avisa de revisar importes', () => {
    const review = validateExtraction(extraction({ currency: 'USD' }))
    expect(review.warnings.some((w) => w.includes('USD'))).toBe(true)
  })
})

describe('coincidencia de proveedor por NIF', () => {
  const suppliers = [
    { id: 's1', nif: 'A58818501' },
    { id: 's2', nif: 'FR12345678901' },
    { id: 's3', nif: null },
  ]

  it('compara normalizando espacios, guiones y mayúsculas', () => {
    expect(normalizeNif(' a-5881.8501 ')).toBe('A58818501')
    expect(matchSupplierByNif('a 5881 8501', suppliers)).toBe('s1')
  })

  it('sin coincidencia o sin NIF no hay proveedor sugerido', () => {
    expect(matchSupplierByNif('A00000000', suppliers)).toBeNull()
    expect(matchSupplierByNif(null, suppliers)).toBeNull()
    expect(matchSupplierByNif('  ', suppliers)).toBeNull()
  })
})
