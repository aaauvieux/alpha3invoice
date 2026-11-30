// Constructores de borradores a partir de otros documentos. Funciones puras: no leen ni escriben la BD.
// Las líneas salen como datos listos para insertar. La rectificativa niega las cantidades.

import { deliveryHeadingText } from './heading'
import { rectificationFor, type RectificationCode } from './rectification'

export type SourceLine = {
  product_id: string | null
  description: string
  quantity: number
  unit_price: number
  discount_pct: number
  vat_rate: number
  surcharge_rate: number
}

export type NewLine = SourceLine

export type NewDraftHeader = {
  customer_id: string | null
  invoice_type: string | null
  discount_pct: number
  irpf_rate: number
  notes: string | null
  project_id: string | null
  rectified_document_id: string | null
  rectification_reason: string | null
  rectification_type: string | null
  due_date: string | null
  operation_date: string | null
}

export type NewDraft = { header: NewDraftHeader; lines: NewLine[] }

export type SourceHeader = {
  id: string
  full_number: string | null
  issue_date: string | null
  invoice_type: string | null
  customer_id: string | null
  discount_pct: number
  irpf_rate: number
  notes: string | null
  project_id: string | null
}

// Rectificativa: mismas líneas con la cantidad negada. El tipo R1–R4 se elige; R5 si la original es F2.
export function buildCreditNoteDraft(input: {
  source: SourceHeader
  lines: SourceLine[]
  chosen: RectificationCode
  reason: string
}): NewDraft {
  const { source } = input
  return {
    header: {
      customer_id: source.customer_id,
      invoice_type: rectificationFor(source.invoice_type, input.chosen),
      discount_pct: source.discount_pct,
      irpf_rate: source.irpf_rate,
      notes: source.notes,
      project_id: source.project_id,
      rectified_document_id: source.id,
      rectification_reason: input.reason.trim(),
      rectification_type: 'I',
      due_date: null,
      operation_date: null,
    },
    lines: input.lines.map((line) => ({ ...line, quantity: -Math.abs(line.quantity) })),
  }
}

// Presupuesto -> factura: mismas líneas y cabecera, tipo F1 (el presupuesto exige cliente).
export function buildInvoiceFromQuote(input: { source: SourceHeader; lines: SourceLine[] }): NewDraft {
  const { source } = input
  return {
    header: {
      customer_id: source.customer_id,
      invoice_type: 'F1',
      discount_pct: source.discount_pct,
      irpf_rate: source.irpf_rate,
      notes: source.notes,
      project_id: source.project_id,
      rectified_document_id: null,
      rectification_reason: null,
      rectification_type: null,
      due_date: null,
      operation_date: null,
    },
    lines: input.lines,
  }
}

// Albaranes -> una factura: por cada albarán, una línea de encabezado en negrita y sus líneas.
// Los albaranes deben ser del mismo cliente y estar emitidos y sin facturar (lo valida la acción).
export function buildInvoiceFromDeliveryNotes(input: {
  notes: { source: SourceHeader; lines: SourceLine[] }[]
  discountPct?: number
  irpfRate?: number
}): NewDraft {
  const [first] = input.notes
  const lines: NewLine[] = []
  for (const note of input.notes) {
    lines.push({
      product_id: null,
      description: deliveryHeadingText(note.source.full_number ?? 'sin número', note.source.issue_date),
      quantity: 0,
      unit_price: 0,
      discount_pct: 0,
      vat_rate: 0,
      surcharge_rate: 0,
    })
    lines.push(...note.lines)
  }
  return {
    header: {
      customer_id: first?.source.customer_id ?? null,
      invoice_type: 'F1',
      discount_pct: input.discountPct ?? 0,
      irpf_rate: input.irpfRate ?? 0,
      notes: null,
      project_id: first?.source.project_id ?? null,
      rectified_document_id: null,
      rectification_reason: null,
      rectification_type: null,
      due_date: null,
      operation_date: null,
    },
    lines,
  }
}

// Albaranes a facturar: deben ser todos del mismo cliente y no estar ya facturados.
export function deliveryGroupProblem(
  sources: { customer_id: string | null; invoiced: boolean; status: string }[]
): string | null {
  if (sources.length === 0) return 'Selecciona al menos un albarán.'
  if (sources.some((s) => s.status === 'draft')) return 'Los borradores de albarán no se pueden facturar.'
  if (sources.some((s) => s.invoiced)) return 'Alguno de los albaranes ya está facturado.'
  const first = sources[0]?.customer_id ?? null
  if (sources.some((s) => (s.customer_id ?? null) !== first)) {
    return 'Los albaranes deben ser del mismo cliente.'
  }
  return null
}
