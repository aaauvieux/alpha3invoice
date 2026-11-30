import { describe, expect, it } from 'vitest'
import { buildInvoicePdfModel, type PdfDocumentInput, type PdfTenantInput } from './model'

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
  full_number: 'S2026-0001',
  invoice_type: 'F2',
  issue_date: '2026-03-10',
  operation_date: null,
  due_date: null,
  customer_name: null,
  customer_nif: null,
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
  { description: 'Café', quantity: 1, unit_price: 100, discount_pct: 0, vat_rate: 21, surcharge_rate: 0, line_base: 100 },
]
const breakdown = [{ vat_rate: 21, surcharge_rate: 0, base: 100, vat_amount: 21, surcharge_amount: 0 }]

describe('PDF de factura simplificada', () => {
  it('sin cliente: sin bloque de destinatario y con título de simplificada', () => {
    const model = buildInvoicePdfModel(base, lines, breakdown, tenant)
    expect(model.recipient).toBeNull()
    expect(model.title).toBe('FACTURA SIMPLIFICADA')
  })

  it('F2 imprime "IVA incluido" junto al total', () => {
    const model = buildInvoicePdfModel(base, lines, breakdown, tenant)
    expect(model.totals.vatIncludedNote).toBe('IVA incluido')
  })

  it('F2 con cliente imprime el destinatario como hasta ahora', () => {
    const model = buildInvoicePdfModel({ ...base, customer_name: 'Ana Pérez', customer_nif: '12345678Z' }, lines, breakdown, tenant)
    expect(model.recipient?.name).toBe('Ana Pérez')
    expect(model.recipient?.nif).toBe('12345678Z')
  })

  it('F1 no lleva la nota de IVA incluido', () => {
    const model = buildInvoicePdfModel({ ...base, invoice_type: 'F1', customer_name: 'Ana Pérez' }, lines, breakdown, tenant)
    expect(model.totals.vatIncludedNote).toBeNull()
    expect(model.title).toBe('FACTURA')
  })
})
