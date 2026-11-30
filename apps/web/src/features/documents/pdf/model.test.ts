import { describe, expect, it } from 'vitest'
import { formatDateOnly } from '../../../lib/dates'
import { buildInvoicePdfModel, seriesOf, type PdfDocumentInput, type PdfTenantInput } from './model'

const tenant: PdfTenantInput = {
  legal_name: 'Acme Servicios SL',
  nif: 'B12345674',
  address_line: 'Calle Mayor 1',
  postal_code: '28001',
  city: 'Madrid',
  province: 'Madrid',
  country: 'España',
  email: 'facturas@acme.example',
  phone: '912 345 678',
  document_footer: 'Inscrita en el Registro Mercantil.',
  brand_color: '#0f766e',
  logo_path: null,
}

const issued: PdfDocumentInput = {
  status: 'issued',
  full_number: 'F2026-0001',
  invoice_type: 'F1',
  issue_date: '2026-11-29',
  operation_date: null,
  due_date: '2026-12-29',
  customer_name: 'Cliente Demo SA',
  customer_nif: 'A58818501',
  customer_address: 'Avenida Libertad 5',
  customer_postal_code: '46001',
  customer_city: 'Valencia',
  customer_province: 'Valencia',
  customer_country: 'España',
  notes: 'Pago por transferencia.',
  irpf_rate: 0,
  tax_base: 250,
  vat_total: 47,
  surcharge_total: 0,
  irpf_amount: 0,
  total: 297,
}

const lines = [
  { description: 'Consultoría', quantity: 2, unit_price: 100, discount_pct: 0, vat_rate: 21, surcharge_rate: 0, line_base: 200 },
  { description: 'Formación', quantity: 1, unit_price: 50, discount_pct: 0, vat_rate: 10, surcharge_rate: 0, line_base: 50 },
]

const breakdown = [
  { vat_rate: 21, surcharge_rate: 0, base: 200, vat_amount: 42, surcharge_amount: 0 },
  { vat_rate: 10, surcharge_rate: 0, base: 50, vat_amount: 5, surcharge_amount: 0 },
]

describe('buildInvoicePdfModel: cabecera', () => {
  it('F1 usa el título FACTURA y el número completo', () => {
    const model = buildInvoicePdfModel(issued, lines, breakdown, tenant)
    expect(model.title).toBe('FACTURA')
    expect(model.numberLabel).toBe('F2026-0001')
    expect(model.series).toBe('F2026')
    expect(model.isDraft).toBe(false)
  })

  it('F2 usa el título FACTURA SIMPLIFICADA', () => {
    const model = buildInvoicePdfModel({ ...issued, invoice_type: 'F2' }, lines, breakdown, tenant)
    expect(model.title).toBe('FACTURA SIMPLIFICADA')
  })

  it('formatea la fecha de expedición en es-ES', () => {
    const model = buildInvoicePdfModel(issued, lines, breakdown, tenant)
    expect(model.issueDate).toBe('29 de noviembre de 2026')
  })

  it('muestra la fecha de operación sólo si es distinta de la de expedición', () => {
    expect(buildInvoicePdfModel(issued, lines, breakdown, tenant).operationDate).toBeNull()
    expect(buildInvoicePdfModel({ ...issued, operation_date: '2026-11-29' }, lines, breakdown, tenant).operationDate).toBeNull()
    expect(buildInvoicePdfModel({ ...issued, operation_date: '2026-11-20' }, lines, breakdown, tenant).operationDate).not.toBeNull()
  })

  it('incluye la fecha de vencimiento cuando existe', () => {
    expect(buildInvoicePdfModel(issued, lines, breakdown, tenant).dueDate).not.toBeNull()
    expect(buildInvoicePdfModel({ ...issued, due_date: null }, lines, breakdown, tenant).dueDate).toBeNull()
  })
})

describe('buildInvoicePdfModel: emisor y destinatario', () => {
  it('construye la dirección del emisor y el contacto', () => {
    const model = buildInvoicePdfModel(issued, lines, breakdown, tenant)
    expect(model.issuer.addressLines).toEqual(['Calle Mayor 1', '28001 Madrid', 'Madrid, España'])
    expect(model.issuer.contact).toBe('facturas@acme.example · 912 345 678')
  })

  it('omite las líneas de dirección vacías', () => {
    const model = buildInvoicePdfModel(issued, lines, breakdown, { ...tenant, address_line: null, province: null })
    expect(model.issuer.addressLines).toEqual(['28001 Madrid', 'España'])
  })

  it('el destinatario viene del snapshot del documento', () => {
    const model = buildInvoicePdfModel(issued, lines, breakdown, tenant)
    expect(model.recipient).toEqual({
      name: 'Cliente Demo SA',
      nif: 'A58818501',
      addressLines: ['Avenida Libertad 5', '46001 Valencia', 'Valencia, España'],
    })
  })

  it('una factura simplificada sin destinatario no tiene bloque de cliente', () => {
    const model = buildInvoicePdfModel({ ...issued, invoice_type: 'F2', customer_name: null }, lines, breakdown, tenant)
    expect(model.recipient).toBeNull()
  })
})

describe('buildInvoicePdfModel: totales', () => {
  it('sin IRPF ni recargo no imprime esas filas', () => {
    const model = buildInvoicePdfModel(issued, lines, breakdown, tenant)
    expect(model.totals.irpf).toBeNull()
    expect(model.totals.surchargeTotal).toBeNull()
    expect(model.breakdown.every((row) => row.surcharge === null)).toBe(true)
  })

  it('imprime IRPF con tipo e importe cuando es mayor que cero', () => {
    const model = buildInvoicePdfModel(
      { ...issued, irpf_rate: 15, irpf_amount: 37.5, total: 259.5 },
      lines,
      breakdown,
      tenant
    )
    expect(model.totals.irpf).toEqual({ rate: '15 %', amount: expect.stringContaining('37,50') })
  })

  it('imprime recargo de equivalencia en el desglose y en totales', () => {
    const withSurcharge = [{ vat_rate: 21, surcharge_rate: 5.2, base: 100, vat_amount: 21, surcharge_amount: 5.2 }]
    const model = buildInvoicePdfModel(
      { ...issued, surcharge_total: 5.2, total: 126.2, tax_base: 100, vat_total: 21 },
      [lines[0]!],
      withSurcharge,
      tenant
    )
    expect(model.totals.surchargeTotal).not.toBeNull()
    expect(model.breakdown[0]?.surcharge).toEqual({ rate: '5,2 %', amount: expect.stringContaining('5,20') })
  })

  it('formatea importes en euros con separador español', () => {
    const model = buildInvoicePdfModel({ ...issued, total: 12345.5 }, lines, breakdown, tenant)
    expect(model.totals.total).toContain('12.345,50')
    expect(model.totals.total).toContain('€')
  })

  it('descuento de línea sólo se muestra si es mayor que cero', () => {
    const model = buildInvoicePdfModel(issued, [{ ...lines[0]!, discount_pct: 10 }, lines[1]!], breakdown, tenant)
    expect(model.lines[0]?.discount).toBe('10 %')
    expect(model.lines[1]?.discount).toBe('—')
  })
})

describe('buildInvoicePdfModel: borrador', () => {
  it('marca el borrador y no muestra número ni serie', () => {
    const model = buildInvoicePdfModel({ ...issued, status: 'draft', full_number: null, issue_date: null }, lines, breakdown, tenant)
    expect(model.isDraft).toBe(true)
    expect(model.numberLabel).toBe('Borrador')
    expect(model.series).toBeNull()
    expect(model.issueDate).toBeNull()
  })
})

describe('buildInvoicePdfModel: logo y color', () => {
  it('sin logo, hasLogo es false', () => {
    expect(buildInvoicePdfModel(issued, lines, breakdown, tenant).hasLogo).toBe(false)
  })

  it('con logo embebido, hasLogo es true', () => {
    expect(buildInvoicePdfModel(issued, lines, breakdown, tenant, { hasLogo: true }).hasLogo).toBe(true)
  })

  it('usa el color de marca válido', () => {
    expect(buildInvoicePdfModel(issued, lines, breakdown, tenant).brandColor).toBe('#0f766e')
  })

  it('usa un gris pizarra si el color no es un hex válido', () => {
    expect(buildInvoicePdfModel(issued, lines, breakdown, { ...tenant, brand_color: 'red' }).brandColor).toBe('#1f2937')
    expect(buildInvoicePdfModel(issued, lines, breakdown, { ...tenant, brand_color: null }).brandColor).toBe('#1f2937')
  })
})

describe('helpers de fecha y serie', () => {
  it('formatDateOnly no desplaza el día por zona horaria', () => {
    expect(formatDateOnly('2026-01-01')).toBe('01 de enero de 2026')
  })

  it('seriesOf extrae la parte antes del guion', () => {
    expect(seriesOf('F2026-0001')).toBe('F2026')
    expect(seriesOf('0001')).toBeNull()
    expect(seriesOf(null)).toBeNull()
  })
})
