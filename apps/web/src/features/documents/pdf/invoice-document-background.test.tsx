import { renderToBuffer } from '@react-pdf/renderer'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { mmToPt } from '../../branding/geometry'
import type { ResolvedTemplate } from '../../branding/template'
import { InvoiceDocument } from './invoice-document'
import { buildInvoicePdfModel, type PdfBreakdownInput, type PdfDocumentInput, type PdfLineInput, type PdfTenantInput } from './model'

const tenant: PdfTenantInput = {
  legal_name: 'Acme Servicios SL',
  nif: 'B12345674',
  address_line: 'Calle Mayor 1',
  postal_code: '28001',
  city: 'Madrid',
  province: 'Madrid',
  country: 'España',
  email: null,
  phone: null,
  document_footer: null,
  brand_color: null,
  logo_path: null,
}

const document: PdfDocumentInput = {
  status: 'draft',
  full_number: null,
  invoice_type: 'F1',
  issue_date: null,
  operation_date: null,
  due_date: null,
  customer_name: 'Cliente Demo SA',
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

const lines: PdfLineInput[] = [
  { description: 'Servicio', quantity: 1, unit_price: 100, discount_pct: 0, vat_rate: 21, surcharge_rate: 0, line_base: 100 },
]
const breakdown: PdfBreakdownInput[] = [{ vat_rate: 21, surcharge_rate: 0, base: 100, vat_amount: 21, surcharge_amount: 0 }]

const template: ResolvedTemplate = {
  source: 'own',
  backgroundPath: 'x.jpg',
  marginsMm: { top: 40, bottom: 30, left: 20, right: 20 },
  marginsPt: { top: mmToPt(40), bottom: mmToPt(30), left: mmToPt(20), right: mmToPt(20) },
  accentColor: '#7c2d12',
  footerText: 'Inscrita en el Registro Mercantil de Madrid.',
  showLogo: false,
}

describe('InvoiceDocument con fondo y plantilla (react-pdf)', () => {
  it('dibuja un fondo JPEG a página completa sin romper el PDF', async () => {
    const jpeg = await sharp({ create: { width: 210, height: 297, channels: 3, background: { r: 250, g: 240, b: 220 } } })
      .jpeg({ quality: 85 })
      .toBuffer()
    const model = buildInvoicePdfModel(document, lines, breakdown, tenant, { template })
    const buffer = await renderToBuffer(
      <InvoiceDocument model={model} logo={null} background={{ data: jpeg, format: 'jpg' }} />
    )
    expect(buffer.subarray(0, 5).toString('latin1')).toBe('%PDF-')
    expect(buffer.length).toBeGreaterThan(jpeg.length)
  })

  it('genera PDF con márgenes y pie de plantilla sin fondo', async () => {
    const model = buildInvoicePdfModel(document, lines, breakdown, tenant, { template: { ...template, backgroundPath: null } })
    const buffer = await renderToBuffer(<InvoiceDocument model={model} logo={null} />)
    expect(buffer.subarray(0, 5).toString('latin1')).toBe('%PDF-')
  })
})
