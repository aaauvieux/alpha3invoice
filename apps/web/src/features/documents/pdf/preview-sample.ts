import type { PdfBreakdownInput, PdfDocumentInput, PdfLineInput } from './model'

// Datos ficticios para la vista previa de plantillas. Nada de esto es un registro real.
export function sampleDocument(issueDate: string): PdfDocumentInput {
  return {
    status: 'draft',
    full_number: null,
    invoice_type: 'F1',
    issue_date: issueDate,
    operation_date: null,
    due_date: null,
    customer_name: 'Cliente de ejemplo, S.L.',
    customer_nif: 'B00000000',
    customer_address: 'Calle de ejemplo, 1',
    customer_postal_code: '00000',
    customer_city: 'Ciudad',
    customer_province: 'Provincia',
    customer_country: 'España',
    notes: 'Vista previa con datos de ejemplo.',
    irpf_rate: 0,
    tax_base: 290,
    vat_total: 60.9,
    surcharge_total: 0,
    irpf_amount: 0,
    total: 350.9,
  }
}

export const SAMPLE_LINES: PdfLineInput[] = [
  { description: 'Servicio de ejemplo', quantity: 2, unit_price: 100, discount_pct: 0, vat_rate: 21, surcharge_rate: 0, line_base: 200 },
  { description: 'Producto de ejemplo', quantity: 1, unit_price: 100, discount_pct: 10, vat_rate: 21, surcharge_rate: 0, line_base: 90 },
]

export const SAMPLE_BREAKDOWN: PdfBreakdownInput[] = [
  { vat_rate: 21, surcharge_rate: 0, base: 290, vat_amount: 60.9, surcharge_amount: 0 },
]
