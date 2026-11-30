import * as z from 'zod'
import { parseDecimal } from '../../lib/parse-decimal'

// Esquema compartido cliente-servidor. Los importes llegan como texto (tal como los escribe
// el usuario) y se convierten con parseDecimal. No importar nada de servidor aquí.

export const INVOICE_TYPES = ['F1', 'F2'] as const
export type InvoiceType = (typeof INVOICE_TYPES)[number]

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/

export const MAX_LINES = 200

export type LineFields = {
  id: string | null
  product_id: string | null
  description: string
  quantity: string
  unit_price: string
  discount_pct: string
  vat_rate: string
  surcharge_rate: string
}

export type DraftFields = {
  id: string | null
  customer_id: string | null
  invoice_type: InvoiceType
  operation_date: string | null
  due_date: string | null
  discount_pct: string
  irpf_rate: string
  notes: string
  lines: LineFields[]
}

export type ParsedLine = {
  id: string | null
  product_id: string | null
  description: string
  quantity: number
  unit_price: number
  discount_pct: number
  vat_rate: number
  surcharge_rate: number
}

export type ParsedDraft = {
  id: string | null
  customer_id: string | null
  invoice_type: InvoiceType
  operation_date: string | null
  due_date: string | null
  discount_pct: number
  irpf_rate: number
  notes: string | null
  lines: ParsedLine[]
}

const optionalUuid = z.string().nullable().refine((v) => v === null || UUID.test(v), 'Identificador no válido.')
const optionalDate = z
  .string()
  .nullable()
  .refine((v) => v === null || (DATE.test(v) && !Number.isNaN(Date.parse(v))), 'Fecha no válida.')

const lineSchema = z.object({
  id: optionalUuid,
  product_id: optionalUuid,
  description: z.string().trim().min(1, 'Describe la línea.').max(500, 'Máximo 500 caracteres.'),
  quantity: z.string(),
  unit_price: z.string(),
  discount_pct: z.string(),
  vat_rate: z.string(),
  surcharge_rate: z.string(),
})

export const draftSchema = z.object({
  id: optionalUuid,
  customer_id: optionalUuid,
  invoice_type: z.enum(INVOICE_TYPES, { error: 'Tipo de factura no válido.' }),
  operation_date: optionalDate,
  due_date: optionalDate,
  discount_pct: z.string(),
  irpf_rate: z.string(),
  notes: z.string().max(2000, 'Máximo 2000 caracteres.'),
  lines: z.array(lineSchema).max(MAX_LINES, `Máximo ${MAX_LINES} líneas.`),
})

export type IssuePathErrors = Record<string, string[]>

// Convierte errores de Zod en un mapa "ruta" -> mensajes, p. ej. "lines.2.quantity".
export function pathErrorsOf(error: z.ZodError): IssuePathErrors {
  const out: IssuePathErrors = {}
  for (const issue of error.issues) {
    const key = issue.path.map(String).join('.') || 'form'
    out[key] = [...(out[key] ?? []), issue.message]
  }
  return out
}

function numberIn(
  value: string,
  label: string,
  opts: { min: number; max: number; decimals: number; allowEmpty?: boolean },
  issue: (message: string) => void
): number {
  const parsed = parseDecimal(value)
  if (!parsed.ok) {
    if (parsed.reason === 'empty' && opts.allowEmpty) return 0
    issue(parsed.reason === 'empty' ? `Introduce ${label}.` : `Formato de ${label} no válido.`)
    return 0
  }
  if (parsed.decimals > opts.decimals) issue(`${capitalize(label)}: máximo ${opts.decimals} decimales.`)
  if (parsed.value < opts.min || parsed.value > opts.max) {
    issue(`${capitalize(label)} fuera de rango (${opts.min}–${opts.max}).`)
  }
  return parsed.value
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// Validación completa: estructura + reglas numéricas. Devuelve datos listos para la BD.
export function parseDraft(input: unknown): { ok: true; data: ParsedDraft } | { ok: false; errors: IssuePathErrors } {
  const structural = draftSchema.safeParse(input)
  if (!structural.success) return { ok: false, errors: pathErrorsOf(structural.error) }

  const errors: IssuePathErrors = {}
  const add = (path: string) => (message: string) => {
    errors[path] = [...(errors[path] ?? []), message]
  }

  const d = structural.data
  const discount = numberIn(d.discount_pct, 'descuento', { min: 0, max: 100, decimals: 2 }, add('discount_pct'))
  const irpf = numberIn(d.irpf_rate, 'IRPF', { min: 0, max: 100, decimals: 2 }, add('irpf_rate'))

  const lines: ParsedLine[] = d.lines.map((line, index) => {
    const at = (field: string) => add(`lines.${index}.${field}`)
    return {
      id: line.id,
      product_id: line.product_id,
      description: line.description,
      quantity: numberIn(line.quantity, 'cantidad', { min: 0.001, max: 1_000_000_000, decimals: 3 }, at('quantity')),
      unit_price: numberIn(line.unit_price, 'precio', { min: 0, max: 1_000_000_000, decimals: 4 }, at('unit_price')),
      discount_pct: numberIn(line.discount_pct, 'descuento', { min: 0, max: 100, decimals: 2, allowEmpty: true }, at('discount_pct')),
      vat_rate: numberIn(line.vat_rate, 'IVA', { min: 0, max: 100, decimals: 2 }, at('vat_rate')),
      surcharge_rate: numberIn(line.surcharge_rate, 'recargo', { min: 0, max: 100, decimals: 2, allowEmpty: true }, at('surcharge_rate')),
    }
  })

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    data: {
      id: d.id,
      customer_id: d.customer_id,
      invoice_type: d.invoice_type,
      operation_date: d.operation_date,
      due_date: d.due_date,
      discount_pct: discount,
      irpf_rate: irpf,
      notes: d.notes.trim() || null,
      lines,
    },
  }
}

// Emisión: fecha de emisión obligatoria (YYYY-MM-DD).
export const issueSchema = z.object({
  id: z.string().refine((v) => UUID.test(v), 'Factura no válida.'),
  issue_date: z
    .string()
    .refine((v) => DATE.test(v) && !Number.isNaN(Date.parse(v)), 'Indica una fecha de emisión válida.'),
})
