import { renderToBuffer } from '@react-pdf/renderer'
import { describe, expect, it } from 'vitest'
import { InvoiceDocument } from './invoice-document'
import { buildInvoicePdfModel } from './model'

const tenant = {
  legal_name: 'Acme Servicios SL',
  nif: 'B12345674',
  address_line: 'Calle Mayor 1',
  postal_code: '28001',
  city: 'Madrid',
  province: 'Madrid',
  country: 'España',
  email: null,
  phone: null,
  document_footer: 'Inscrita en el Registro Mercantil.',
  brand_color: null,
  logo_path: null,
}

const document = {
  status: 'issued',
  full_number: 'F2026-0001',
  invoice_type: 'F1',
  issue_date: '2026-11-29',
  operation_date: null,
  due_date: null,
  customer_name: 'Cliente Demo SA',
  customer_nif: 'A58818501',
  customer_address: 'Avenida Libertad 5',
  customer_postal_code: '46001',
  customer_city: 'Valencia',
  customer_province: 'Valencia',
  customer_country: 'España',
  notes: 'Gracias por su confianza.',
  irpf_rate: 15,
  tax_base: 250,
  vat_total: 47,
  surcharge_total: 0,
  irpf_amount: 37.5,
  total: 259.5,
}

const lines = [
  { description: 'Consultoría', quantity: 2, unit_price: 100, discount_pct: 0, vat_rate: 21, surcharge_rate: 0, line_base: 200 },
  { description: 'Formación', quantity: 1, unit_price: 50, discount_pct: 0, vat_rate: 10, surcharge_rate: 0, line_base: 50 },
]

const breakdown = [
  { vat_rate: 21, surcharge_rate: 0, base: 200, vat_amount: 42, surcharge_amount: 0 },
  { vat_rate: 10, surcharge_rate: 0, base: 50, vat_amount: 5, surcharge_amount: 0 },
]

async function render(model: ReturnType<typeof buildInvoicePdfModel>): Promise<Buffer> {
  return renderToBuffer(<InvoiceDocument model={model} logo={null} />)
}

describe('InvoiceDocument (react-pdf)', () => {
  it('genera un PDF válido para una factura emitida', async () => {
    const buffer = await render(buildInvoicePdfModel(document, lines, breakdown, tenant))
    expect(buffer.subarray(0, 5).toString('latin1')).toBe('%PDF-')
    expect(buffer.length).toBeGreaterThan(1000)
  })

  it('genera un PDF válido para un borrador con marca de agua', async () => {
    const draft = buildInvoicePdfModel({ ...document, status: 'draft', full_number: null, issue_date: null }, lines, breakdown, tenant)
    const buffer = await render(draft)
    expect(buffer.subarray(0, 5).toString('latin1')).toBe('%PDF-')
  })

  it('genera un PDF para factura simplificada sin destinatario, con recargo y con muchas líneas', async () => {
    const many = Array.from({ length: 60 }, (_, index) => ({
      description: `Concepto ${index + 1} con descripción larga para forzar salto de línea`,
      quantity: 1,
      unit_price: 10,
      discount_pct: 0,
      vat_rate: 21,
      surcharge_rate: 0,
      line_base: 10,
    }))
    const model = buildInvoicePdfModel(
      { ...document, invoice_type: 'F2', customer_name: null, surcharge_total: 5.2 },
      many,
      [{ vat_rate: 21, surcharge_rate: 5.2, base: 600, vat_amount: 126, surcharge_amount: 31.2 }],
      { ...tenant, brand_color: '#0f766e' }
    )
    const buffer = await render(model)
    expect(buffer.subarray(0, 5).toString('latin1')).toBe('%PDF-')
  })
})
