import { describe, expect, it } from 'vitest'
import { buildInvoicePdfModel, kindTitle, type PdfDocumentInput, type PdfTenantInput } from './model'

const tenant: PdfTenantInput = {
  legal_name: 'Comercio Demo SL',
  nif: 'B11111111',
  address_line: null,
  postal_code: null,
  city: null,
  province: null,
  country: 'España',
  email: null,
  phone: null,
  document_footer: null,
  brand_color: null,
  logo_path: null,
}

const base: PdfDocumentInput = {
  status: 'issued',
  full_number: 'P2026-0001',
  invoice_type: null,
  issue_date: '2026-03-10',
  operation_date: null,
  due_date: '2026-04-09',
  customer_name: 'Ana Pérez',
  customer_nif: '12345678Z',
  customer_address: null,
  customer_postal_code: null,
  customer_city: null,
  customer_province: null,
  customer_country: null,
  notes: null,
  irpf_rate: 0,
  tax_base: 100,
  vat_total: 21,
  surcharge_total: 0,
  irpf_amount: 0,
  total: 121,
}

const lines = [
  { description: 'Diseño web', quantity: 1, unit_price: 100, discount_pct: 0, vat_rate: 21, surcharge_rate: 0, line_base: 100 },
]
const breakdown = [{ vat_rate: 21, surcharge_rate: 0, base: 100, vat_amount: 21, surcharge_amount: 0 }]

describe('títulos por tipo', () => {
  it('cada tipo tiene su título', () => {
    expect(kindTitle('invoice', false)).toBe('FACTURA')
    expect(kindTitle('invoice', true)).toBe('FACTURA SIMPLIFICADA')
    expect(kindTitle('credit_note', false)).toBe('FACTURA RECTIFICATIVA')
    expect(kindTitle('quote', false)).toBe('PRESUPUESTO')
    expect(kindTitle('delivery_note', false)).toBe('ALBARÁN')
  })
})

describe('presupuesto', () => {
  it('usa "Válido hasta" y no lleva la nota de IVA incluido', () => {
    const model = buildInvoicePdfModel({ ...base, doc_type: 'quote' }, lines, breakdown, tenant)
    expect(model.kind).toBe('quote')
    expect(model.title).toBe('PRESUPUESTO')
    expect(model.dueLabel).toBe('Válido hasta')
    expect(model.totals.vatIncludedNote).toBeNull()
    expect(model.valued).toBe(true)
  })
})

describe('albarán', () => {
  it('valorado: muestra importes y desglose', () => {
    const model = buildInvoicePdfModel({ ...base, doc_type: 'delivery_note' }, lines, breakdown, tenant, { valued: true })
    expect(model.lines[0]?.amount).not.toBe('')
    expect(model.breakdown).toHaveLength(1)
  })

  it('sin valorar: oculta precios, IVA, importes y totales; conserva cantidades y descripciones', () => {
    const model = buildInvoicePdfModel({ ...base, doc_type: 'delivery_note' }, lines, breakdown, tenant, { valued: false })
    expect(model.valued).toBe(false)
    expect(model.breakdown).toEqual([])
    const [line] = model.lines
    expect(line?.description).toBe('Diseño web')
    expect(line?.quantity).toBe('1')
    expect(line?.unitPrice).toBe('')
    expect(line?.discount).toBe('')
    expect(line?.vatRate).toBe('')
    expect(line?.amount).toBe('')
  })

  it('una línea de encabezado (cantidad 0, precio 0) se marca para imprimirla en negrita', () => {
    const headingLines = [
      { description: 'Albarán A2026-0001 del 03/03/2026', quantity: 0, unit_price: 0, discount_pct: 0, vat_rate: 0, surcharge_rate: 0, line_base: 0 },
      ...lines,
    ]
    const model = buildInvoicePdfModel({ ...base, doc_type: 'invoice' }, headingLines, breakdown, tenant)
    expect(model.lines[0]?.heading).toBe(true)
    expect(model.lines[1]?.heading).toBe(false)
  })
})

describe('rectificativa', () => {
  const credit: PdfDocumentInput = {
    ...base,
    doc_type: 'credit_note',
    full_number: 'R2026-0001',
    invoice_type: 'R2',
    rectified_number: 'F2026-0007',
    rectified_issue_date: '2026-02-20',
    rectification_reason: 'Devolución de material',
    tax_base: -100,
    vat_total: -21,
    total: -121,
  }
  const negativeLines = [
    { description: 'Diseño web', quantity: -1, unit_price: 100, discount_pct: 0, vat_rate: 21, surcharge_rate: 0, line_base: -100 },
  ]
  const negativeBreakdown = [{ vat_rate: 21, surcharge_rate: 0, base: -100, vat_amount: -21, surcharge_amount: 0 }]

  it('muestra el bloque de rectificación con original, tipo y motivo', () => {
    const model = buildInvoicePdfModel(credit, negativeLines, negativeBreakdown, tenant)
    expect(model.rectification).toEqual([
      'Rectifica la factura F2026-0007 de fecha 20/02/2026',
      'Tipo R2 · Rectificación por diferencias',
      'Motivo: Devolución de material',
    ])
    expect(model.title).toBe('FACTURA RECTIFICATIVA')
    expect(model.totals.total).toMatch(/-/)
  })

  it('una factura normal no tiene bloque de rectificación', () => {
    const model = buildInvoicePdfModel({ ...base, doc_type: 'invoice', invoice_type: 'F1' }, lines, breakdown, tenant)
    expect(model.rectification).toBeNull()
  })
})
