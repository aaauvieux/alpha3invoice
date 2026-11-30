// Forma normalizada de lo que devuelve la IA, tras parsear. Funciones puras (sin red ni base de datos).
import { isValidDateOnly } from '../../../lib/dates'

type ExtractedTaxLine = {
  vatRate: number | null
  base: number | null
  vatAmount: number | null
  surchargeRate: number | null
  surchargeAmount: number | null
}

export type ConfidenceKey = 'supplier' | 'invoiceNumber' | 'issueDate' | 'total' | 'taxLines'

export type Extraction = {
  supplier: { legalName: string | null; nif: string | null; address: string | null; postalCode: string | null; city: string | null; country: string | null }
  invoiceNumber: string | null
  issueDate: string | null
  operationDate: string | null
  dueDate: string | null
  currency: string | null
  description: string | null
  taxLines: ExtractedTaxLine[]
  irpfRate: number | null
  irpfAmount: number | null
  total: number | null
  suggestedCategory: string | null
  isSimplified: boolean
  // Confianza 0–1 por campo principal. Null si la IA no la indica.
  confidence: Partial<Record<ConfidenceKey, number | null>>
}

// Número en formato español o internacional: "1.234,56 €", "21%", "(12,00)", "1234.5", "-3".
export function parseMoney(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null
  let text = value.trim()
  if (text === '') return null
  const negative = /^\(.*\)$/.test(text) || text.startsWith('-') || text.startsWith('−')
  text = text.replace(/[€%\s a-zA-Z()−-]/g, '')
  if (text === '') return null
  if (text.includes(',') && text.includes('.')) {
    // El último separador es el decimal: "1.234,56" (español) o "1,234.56" (inglés).
    text = text.lastIndexOf(',') > text.lastIndexOf('.') ? text.replace(/\./g, '').replace(',', '.') : text.replace(/,/g, '')
  } else if (text.includes(',')) {
    text = text.replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    text = text.replace(/\./g, '')
  }
  if (!/^\d+(\.\d+)?$/.test(text)) return null
  const number = Number(text)
  if (!Number.isFinite(number)) return null
  return negative ? -number : number
}

// Fecha YYYY-MM-DD, DD/MM/AAAA, DD-MM-AAAA o DD.MM.AAAA. Null si no es una fecha real.
export function parseDateLoose(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text)
  const human = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text)
  const match = iso ? [iso[1], iso[2], iso[3]] : human ? [human[3], human[2], human[1]] : null
  if (!match) return null
  const ymd = `${match[0]}-${match[1].padStart(2, '0')}-${match[2].padStart(2, '0')}`
  return isValidDateOnly(ymd) ? ymd : null
}

function str(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text === '' ? null : text
}

function obj(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function confidenceOf(value: unknown): number | null {
  const number = parseMoney(value)
  if (number === null) return null
  return Math.min(1, Math.max(0, number))
}

// Parsea el JSON devuelto por el modelo. Nunca lanza: lo que no se entiende queda en null.
export function parseJsonText(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export function parseExtraction(raw: unknown): Extraction {
  const data = obj(raw)
  const supplier = obj(data.supplier)
  const confidence = obj(data.confidence)
  const lines = Array.isArray(data.tax_lines) ? data.tax_lines : []
  return {
    supplier: {
      legalName: str(supplier.legal_name),
      nif: str(supplier.nif),
      address: str(supplier.address),
      postalCode: str(supplier.postal_code),
      city: str(supplier.city),
      country: str(supplier.country),
    },
    invoiceNumber: str(data.invoice_number),
    issueDate: parseDateLoose(data.issue_date),
    operationDate: parseDateLoose(data.operation_date),
    dueDate: parseDateLoose(data.due_date),
    currency: str(data.currency)?.toUpperCase() ?? null,
    description: str(data.description),
    taxLines: lines.map((line) => {
      const l = obj(line)
      return {
        vatRate: parseMoney(l.vat_rate),
        base: parseMoney(l.base),
        vatAmount: parseMoney(l.vat_amount),
        surchargeRate: parseMoney(l.surcharge_rate),
        surchargeAmount: parseMoney(l.surcharge_amount),
      }
    }),
    irpfRate: parseMoney(data.irpf_rate),
    irpfAmount: parseMoney(data.irpf_amount),
    total: parseMoney(data.total),
    suggestedCategory: str(data.suggested_category),
    isSimplified: data.is_simplified === true,
    confidence: {
      supplier: confidenceOf(confidence.supplier),
      invoiceNumber: confidenceOf(confidence.invoice_number),
      issueDate: confidenceOf(confidence.issue_date),
      total: confidenceOf(confidence.total),
      taxLines: confidenceOf(confidence.tax_lines),
    },
  }
}
