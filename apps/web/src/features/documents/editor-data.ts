import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type { CustomerHit } from './actions'
import type { EditorHeader, EditorLine, RectifiedInfo, ServerTotals } from './components/invoice-editor'
import { getInvoiceBreakdown, getInvoiceLines } from './queries'

// Número a texto de formulario con coma decimal ("21,5").
function decimalText(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return ''
  return String(Number(value)).replace('.', ',')
}

async function loadCustomer(tenantId: string, customerId: string | null): Promise<CustomerHit | null> {
  if (!customerId) return null
  const supabase = await createClient()
  const { data } = await supabase
    .from('customers')
    .select('id, legal_name, nif, country_code, payment_terms_days')
    .eq('id', customerId)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  return data ?? null
}

// Factura rectificada de una rectificativa: número, fecha, cliente y tipo (F1/F2) para el editor.
export async function loadRectifiedInfo(tenantId: string, rectifiedId: string | null): Promise<RectifiedInfo | null> {
  if (!rectifiedId) return null
  const supabase = await createClient()
  const { data } = await supabase
    .from('documents')
    .select('full_number, issue_date, customer_name, invoice_type')
    .eq('id', rectifiedId)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!data) return null
  return {
    fullNumber: data.full_number,
    issueDate: data.issue_date,
    customerName: data.customer_name,
    invoiceType: data.invoice_type,
  }
}

// Datos para el editor de un borrador existente (cualquier tipo de documento).
export async function loadDraftEditor(
  tenantId: string,
  doc: {
    id: string
    doc_type: string
    customer_id: string | null
    invoice_type: string | null
    operation_date: string | null
    due_date: string | null
    discount_pct: number
    irpf_rate: number
    notes: string | null
    rectification_reason: string | null
    tax_base: number
    vat_total: number
    surcharge_total: number
    irpf_amount: number
    total: number
  }
) {
  const [customer, lines, breakdown] = await Promise.all([
    loadCustomer(tenantId, doc.customer_id),
    getInvoiceLines(doc.id),
    getInvoiceBreakdown(doc.id),
  ])

  const header: EditorHeader = {
    customer,
    // Rectificativas: su código R (R1–R5). Facturas: F1/F2. Presupuestos y albaranes: vacío.
    invoice_type: doc.doc_type === 'credit_note' ? (doc.invoice_type ?? 'R1') : doc.doc_type === 'invoice' ? (doc.invoice_type === 'F2' ? 'F2' : 'F1') : '',
    operation_date: doc.operation_date ?? '',
    due_date: doc.due_date ?? '',
    discount_pct: decimalText(doc.discount_pct),
    irpf_rate: decimalText(doc.irpf_rate),
    notes: doc.notes ?? '',
    reason: doc.rectification_reason ?? '',
  }

  const editorLines: EditorLine[] = lines.map((line) => ({
    key: line.id,
    id: line.id,
    product_id: line.product_id,
    description: line.description,
    quantity: decimalText(line.quantity),
    unit_price: decimalText(line.unit_price),
    discount_pct: decimalText(line.discount_pct),
    vat_rate: decimalText(line.vat_rate),
    surcharge_rate: decimalText(line.surcharge_rate),
  }))

  const serverTotals: ServerTotals = {
    totals: {
      taxBase: Number(doc.tax_base),
      vatTotal: Number(doc.vat_total),
      surchargeTotal: Number(doc.surcharge_total),
      irpfAmount: Number(doc.irpf_amount),
      total: Number(doc.total),
    },
    breakdown: breakdown.map((row) => ({
      vat_rate: Number(row.vat_rate),
      surcharge_rate: Number(row.surcharge_rate),
      base: Number(row.base),
      vat_amount: Number(row.vat_amount),
      surcharge_amount: Number(row.surcharge_amount),
    })),
  }

  return {
    header,
    lines: editorLines,
    serverTotals,
    initialSurcharge: lines.some((line) => Number(line.surcharge_rate) > 0),
  }
}
