import { describe, expect, it } from 'vitest'
import { mmToPt } from '../../branding/geometry'
import type { ResolvedTemplate } from '../../branding/template'
import { buildInvoicePdfModel, type PdfDocumentInput, type PdfTenantInput } from './model'

const issued: PdfDocumentInput = {
  status: 'issued',
  full_number: 'F2026-0001',
  invoice_type: 'F1',
  issue_date: '2026-03-10',
  operation_date: null,
  due_date: null,
  customer_name: 'Cliente',
  customer_nif: 'B00000000',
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

const tenant: PdfTenantInput = {
  legal_name: 'Empresa Demo SL',
  nif: 'B11111111',
  address_line: null,
  postal_code: null,
  city: null,
  province: null,
  country: 'España',
  email: null,
  phone: null,
  document_footer: 'Pie general',
  brand_color: '#445566',
  logo_path: null,
}

const lines = [
  { description: 'Servicio', quantity: 1, unit_price: 100, discount_pct: 0, vat_rate: 21, surcharge_rate: 0, line_base: 100 },
]
const breakdown = [{ vat_rate: 21, surcharge_rate: 0, base: 100, vat_amount: 21, surcharge_amount: 0 }]

const template: ResolvedTemplate = {
  source: 'own',
  backgroundPath: null,
  marginsMm: { top: 30, bottom: 25, left: 12, right: 10 },
  marginsPt: { top: mmToPt(30), bottom: mmToPt(25), left: mmToPt(12), right: mmToPt(10) },
  accentColor: '#112233',
  footerText: 'Pie de la plantilla',
  showLogo: false,
}

describe('buildInvoicePdfModel con plantilla', () => {
  it('usa el acento, el pie y los márgenes de la plantilla', () => {
    const model = buildInvoicePdfModel(issued, lines, breakdown, tenant, { template })
    expect(model.brandColor).toBe('#112233')
    expect(model.footer).toBe('Pie de la plantilla')
    expect(model.marginsPt.top).toBeCloseTo(mmToPt(30), 5)
    expect(model.marginsPt.right).toBeCloseTo(mmToPt(10), 5)
  })

  it('sin plantilla conserva el color y el pie del tenant y márgenes por defecto', () => {
    const model = buildInvoicePdfModel(issued, lines, breakdown, tenant)
    expect(model.brandColor).toBe('#445566')
    expect(model.footer).toBe('Pie general')
    expect(model.marginsPt.left).toBeCloseTo(mmToPt(15), 5)
    expect(model.marginsPt.top).toBeCloseTo(mmToPt(20), 5)
  })

  it('una plantilla sin pie no muestra el pie del tenant', () => {
    const model = buildInvoicePdfModel(issued, lines, breakdown, tenant, { template: { ...template, footerText: null } })
    expect(model.footer).toBeNull()
  })
})
