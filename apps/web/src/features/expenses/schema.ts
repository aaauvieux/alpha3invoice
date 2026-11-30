// Esquema del formulario de gasto (cliente y servidor). No importar nada de servidor aquí.
import * as z from 'zod'
import { parseDecimal } from '../../lib/parse-decimal'
import { clearNoneFields } from '../../lib/none'
import { isValidDateOnly } from '../../lib/dates'
import { isAcceptableSupplierNif } from '../suppliers/schema'
import { normalizeFiscalId } from '../../lib/validators/nif'
import { computedTotal, totalMatches, type TaxLineAmounts } from './totals'

export const EXPENSE_MAX_LINES = 20

type ExpenseLineInput = TaxLineAmounts & { vatRate: number; surchargeRate: number }

export type ExpenseInput = {
  supplierId: string | null
  supplierName: string | null
  supplierNif: string | null
  invoiceNumber: string | null
  issueDate: string | null
  operationDate: string | null
  dueDate: string | null
  description: string | null
  categoryId: string | null
  irpfRate: number
  irpfAmount: number
  // Total a pagar. Null en borradores sin importe; obligatorio para confirmar.
  total: number | null
  vatDeductible: boolean
  lines: ExpenseLineInput[]
}

const text = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres.`).optional()

// Importe opcional: vacío es válido (se trata como ausente); si hay texto debe ser un número.
const amount = (label: string) =>
  z
    .string()
    .optional()
    .refine((value) => !value || value.trim() === '' || parseDecimal(value).ok, { message: `${label}: introduce un importe válido.` })

const rawLine = z.object({
  vat_rate: z.string(),
  base: z.string(),
  vat_amount: z.string(),
  surcharge_rate: z.string(),
  surcharge_amount: z.string(),
})

const dateField = (label: string) =>
  z
    .string()
    .optional()
    .refine((value) => !value || isValidDateOnly(value), { message: `${label}: la fecha no es válida.` })

const rawExpense = z.object({
  supplier_id: z.string().optional(),
  supplier_name: text(200),
  supplier_nif: text(20),
  invoice_number: text(60),
  issue_date: dateField('Fecha de emisión'),
  operation_date: dateField('Fecha de operación'),
  due_date: dateField('Fecha de vencimiento'),
  description: text(500),
  category_id: z.string().optional(),
  irpf_rate: amount('Retención IRPF (%)'),
  irpf_amount: amount('Importe de retención'),
  total: amount('Total'),
  vat_deductible: z.string().optional(),
  tax_lines: z.string(),
})

// Convierte un importe opcional a número (vacío = 0 o null según el campo).
function numberOrNull(value: string | undefined): number | null {
  if (!value || value.trim() === '') return null
  const parsed = parseDecimal(value)
  return parsed.ok ? parsed.value : null
}

const UUID_OR_EMPTY = z.uuid().or(z.literal(''))

export const expenseSchema = z.preprocess(
  (input) => clearNoneFields(input, ['supplier_id', 'category_id']),
  rawExpense
    .extend({
      supplier_id: UUID_OR_EMPTY.optional(),
      category_id: UUID_OR_EMPTY.optional(),
      tax_lines: z
        .string()
        .transform((raw, ctx) => {
          try {
            return JSON.parse(raw) as unknown
          } catch {
            ctx.addIssue({ code: 'custom', message: 'Las líneas de IVA no son válidas.' })
            return z.NEVER
          }
        })
        .pipe(z.array(rawLine).max(EXPENSE_MAX_LINES, `Máximo ${EXPENSE_MAX_LINES} líneas de IVA.`)),
    })
    .superRefine((data, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message })
      if (data.supplier_nif && !isAcceptableSupplierNif(data.supplier_nif, 'XX')) {
        issue('supplier_nif', 'El NIF del proveedor no es válido.')
      }
      const irpf = numberOrNull(data.irpf_rate)
      if (irpf !== null && (irpf < 0 || irpf > 100)) issue('irpf_rate', 'La retención debe estar entre 0 y 100 %.')
      data.tax_lines.forEach((line, index) => {
        const label = `Línea ${index + 1}`
        const vatRate = parseDecimal(line.vat_rate)
        const base = parseDecimal(line.base)
        const vatAmount = parseDecimal(line.vat_amount)
        if (!vatRate.ok || vatRate.value < 0 || vatRate.value > 100) issue('tax_lines', `${label}: el tipo de IVA debe estar entre 0 y 100 %.`)
        if (!base.ok) issue('tax_lines', `${label}: indica la base imponible.`)
        if (!vatAmount.ok) issue('tax_lines', `${label}: indica la cuota de IVA.`)
        if (line.surcharge_rate.trim() !== '' && !parseDecimal(line.surcharge_rate).ok) issue('tax_lines', `${label}: el recargo no es válido.`)
        if (line.surcharge_amount.trim() !== '' && !parseDecimal(line.surcharge_amount).ok) issue('tax_lines', `${label}: el importe de recargo no es válido.`)
      })
    })
    .transform((data): ExpenseInput => {
      const nonEmpty = (value: string | undefined) => (value ? value : null)
      // Las líneas ya han pasado superRefine: los importes obligatorios son válidos.
      const lines: ExpenseLineInput[] = data.tax_lines.map((line) => ({
        vatRate: numberOrNull(line.vat_rate) ?? 0,
        base: numberOrNull(line.base) ?? 0,
        vatAmount: numberOrNull(line.vat_amount) ?? 0,
        surchargeRate: numberOrNull(line.surcharge_rate) ?? 0,
        surchargeAmount: numberOrNull(line.surcharge_amount) ?? 0,
      }))
      return {
        supplierId: data.supplier_id ? data.supplier_id : null,
        supplierName: nonEmpty(data.supplier_name),
        supplierNif: data.supplier_nif ? normalizeFiscalId(data.supplier_nif) : null,
        invoiceNumber: nonEmpty(data.invoice_number),
        issueDate: nonEmpty(data.issue_date),
        operationDate: nonEmpty(data.operation_date),
        dueDate: nonEmpty(data.due_date),
        description: nonEmpty(data.description),
        categoryId: data.category_id ? data.category_id : null,
        irpfRate: numberOrNull(data.irpf_rate) ?? 0,
        irpfAmount: numberOrNull(data.irpf_amount) ?? 0,
        total: numberOrNull(data.total),
        vatDeductible: data.vat_deductible === 'on' || data.vat_deductible === 'true',
        lines,
      }
    })
)


// Campos planos del formulario tal como llegan (FormData en servidor, estado en cliente).
// Las líneas de IVA viajan como JSON en "tax_lines".
export function rawExpenseFromValues(read: (name: string) => string): Record<string, string> {
  const fields = Object.keys(rawExpense.shape).filter((name) => name !== 'tax_lines')
  const raw: Record<string, string> = {}
  for (const name of fields) raw[name] = read(name)
  raw.tax_lines = read('tax_lines') || '[]'
  return raw
}

// Validación completa del formulario en cliente (sin red): permite mostrar lo que falta antes de confirmar.
export function validateExpenseValues(read: (name: string) => string) {
  return expenseSchema.safeParse(rawExpenseFromValues(read))
}

// Problemas que impiden confirmar. Un borrador puede guardarse con cualquiera de ellos.
export function confirmProblems(value: ExpenseInput): string[] {
  const problems: string[] = []
  if (!value.supplierId && !value.supplierName && !value.supplierNif) problems.push('Indica el proveedor.')
  if (value.supplierNif && !isAcceptableSupplierNif(value.supplierNif, 'XX')) problems.push('El NIF del proveedor no es válido.')
  if (!value.invoiceNumber) problems.push('Indica el número de factura.')
  if (!value.issueDate) problems.push('Indica la fecha de emisión.')
  if (value.lines.length === 0) problems.push('Añade al menos una línea de IVA.')
  if (value.total === null) {
    problems.push('Indica el total.')
  } else if (value.lines.length > 0 && !totalMatches(value.total, value.lines, value.irpfAmount)) {
    const expected = computedTotal(value.lines, value.irpfAmount)
    problems.push(`El total (${value.total}) no cuadra con las bases, el IVA y la retención (${expected}).`)
  }
  return problems
}
