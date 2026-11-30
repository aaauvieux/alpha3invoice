// Valores iniciales del formulario de gasto. Todo se representa como texto editable con coma decimal
// (formato que entiende parseDecimal). Funciones puras.
import type { Extraction } from './ai/extraction'

export type ExpenseLineDefaults = {
  key: string
  vatRate: string
  base: string
  vatAmount: string
  surchargeRate: string
  surchargeAmount: string
}

export type ExpenseFormDefaults = {
  supplierId: string
  supplierName: string
  supplierNif: string
  invoiceNumber: string
  issueDate: string
  operationDate: string
  dueDate: string
  description: string
  categoryId: string
  irpfRate: string
  irpfAmount: string
  total: string
  vatDeductible: boolean
  lines: ExpenseLineDefaults[]
}

// Lectura guardada (columna ai_extraction, JSON). Comprueba la forma mínima; si no encaja, null.
export function extractionFromJson(value: unknown): Extraction | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const candidate = value as Partial<Extraction>
  if (typeof candidate.supplier !== 'object' || candidate.supplier === null) return null
  if (!Array.isArray(candidate.taxLines)) return null
  return candidate as Extraction
}

// Metadatos de la lectura guardados junto a la extracción. Null si no están (lecturas anteriores).
export function aiMetaFromJson(value: unknown): { model: string; fallback: boolean; attempts: number } | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const candidate = value as { model?: unknown; fallback?: unknown; attempts?: unknown }
  if (typeof candidate.model !== 'string') return null
  return {
    model: candidate.model,
    fallback: candidate.fallback === true,
    attempts: typeof candidate.attempts === 'number' ? candidate.attempts : 1,
  }
}

// Número a texto editable en formato español ("121,5"). Vacío si no hay valor.
export function numberText(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return ''
  return String(value).replace('.', ',')
}

const text = (value: string | null | undefined) => value ?? ''

export function emptyFormDefaults(): ExpenseFormDefaults {
  return {
    supplierId: '',
    supplierName: '',
    supplierNif: '',
    invoiceNumber: '',
    issueDate: '',
    operationDate: '',
    dueDate: '',
    description: '',
    categoryId: '',
    irpfRate: '',
    irpfAmount: '',
    total: '',
    vatDeductible: true,
    lines: [],
  }
}

type ExpenseRowLike = {
  supplier_id: string | null
  supplier_name: string | null
  supplier_nif: string | null
  invoice_number: string | null
  issue_date: string | null
  operation_date: string | null
  due_date: string | null
  description: string | null
  category_id: string | null
  irpf_rate: number
  irpf_amount: number
  total: number
  vat_deductible: boolean
}

type TaxLineRowLike = {
  id: string
  vat_rate: number
  base: number
  vat_amount: number
  surcharge_rate: number
  surcharge_amount: number
}

export function formDefaultsFromExpense(row: ExpenseRowLike, lines: TaxLineRowLike[]): ExpenseFormDefaults {
  return {
    supplierId: text(row.supplier_id),
    supplierName: text(row.supplier_name),
    supplierNif: text(row.supplier_nif),
    invoiceNumber: text(row.invoice_number),
    issueDate: text(row.issue_date),
    operationDate: text(row.operation_date),
    dueDate: text(row.due_date),
    description: text(row.description),
    categoryId: text(row.category_id),
    irpfRate: numberText(row.irpf_rate),
    irpfAmount: numberText(row.irpf_amount),
    total: numberText(row.total),
    vatDeductible: row.vat_deductible,
    lines: lines.map((line) => ({
      key: line.id,
      vatRate: numberText(line.vat_rate),
      base: numberText(line.base),
      vatAmount: numberText(line.vat_amount),
      surchargeRate: numberText(line.surcharge_rate),
      surchargeAmount: numberText(line.surcharge_amount),
    })),
  }
}

// Valores sugeridos por la lectura IA. El proveedor y la categoría vienen ya resueltos por el servidor.
export function formDefaultsFromExtraction(
  extraction: Extraction,
  suggestions: { supplierId: string | null; categoryId: string | null },
  lineKey: () => string
): ExpenseFormDefaults {
  return {
    ...emptyFormDefaults(),
    supplierId: suggestions.supplierId ?? '',
    supplierName: text(extraction.supplier.legalName),
    supplierNif: text(extraction.supplier.nif),
    invoiceNumber: text(extraction.invoiceNumber),
    issueDate: text(extraction.issueDate),
    operationDate: text(extraction.operationDate),
    dueDate: text(extraction.dueDate),
    description: text(extraction.description),
    categoryId: suggestions.categoryId ?? '',
    irpfRate: numberText(extraction.irpfRate),
    irpfAmount: numberText(extraction.irpfAmount),
    total: numberText(extraction.total),
    lines: extraction.taxLines.map((line) => ({
      key: lineKey(),
      vatRate: numberText(line.vatRate),
      base: numberText(line.base),
      vatAmount: numberText(line.vatAmount),
      surchargeRate: numberText(line.surchargeRate),
      surchargeAmount: numberText(line.surchargeAmount),
    })),
  }
}
