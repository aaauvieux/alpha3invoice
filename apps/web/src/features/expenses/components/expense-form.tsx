'use client'

import { useActionState, useMemo, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import Link from 'next/link'
import { Plus, Trash2 } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DateField } from '@/components/ui/date-field'
import { Field, SelectField, SwitchField, type SelectOption } from '@/components/ui/field'
import { FormErrorSummary, FormSection, useFocusFirstInvalid, useUnsavedChanges } from '@/components/ui/form-layout'
import { MoneyField } from '@/components/ui/money-input'
import { SummaryGrid } from '@/components/data-table'
import { useActionFeedback } from '@/lib/action-feedback'
import { parseDecimal } from '@/lib/parse-decimal'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { EXPENSE_MAX_LINES, confirmProblems, validateExpenseValues } from '../schema'
import { createExpense, saveExpense, type ExpenseFormState } from '../actions'
import { cents, fromCents, sumLines } from '../totals'
import type { ExpenseFormDefaults, ExpenseLineDefaults } from '../form-defaults'
import type { ConfidenceKey } from '../ai/extraction'
import { CreateSupplierDialog } from './expense-actions'

export type ExpenseFormProps = {
  mode: 'create' | 'edit'
  id?: string
  defaults: ExpenseFormDefaults
  suppliers: { id: string; label: string }[]
  categories: { id: string; name: string }[]
  readOnly?: boolean
  // Avisos de la lectura IA y los campos que señalan. Solo orientativos: se muestran hasta que el gasto se confirma.
  warnings?: string[]
  warnedFields?: ConfidenceKey[]
  aiTotal?: number | null
}

type Values = Record<'supplierId' | 'supplierName' | 'supplierNif' | 'invoiceNumber' | 'issueDate' | 'operationDate' | 'dueDate' | 'description' | 'categoryId' | 'irpfRate' | 'irpfAmount' | 'total', string>

const LABELS: Record<string, string> = {
  supplier_id: 'Proveedor',
  supplier_name: 'Nombre del proveedor',
  supplier_nif: 'NIF del proveedor',
  invoice_number: 'Número de factura',
  issue_date: 'Fecha de emisión',
  operation_date: 'Fecha de operación',
  due_date: 'Fecha de vencimiento',
  description: 'Descripción',
  category_id: 'Categoría',
  irpf_rate: 'Retención IRPF (%)',
  irpf_amount: 'Importe de retención',
  total: 'Total',
  tax_lines: 'Desglose de IVA',
}

const NEW_LINE: Omit<ExpenseLineDefaults, 'key'> = { vatRate: '21', base: '', vatAmount: '', surchargeRate: '', surchargeAmount: '' }

// Texto numérico del formulario a número; lo no válido cuenta como 0 en la vista previa (el servidor valida).
const numberOf = (text: string): number => {
  const parsed = parseDecimal(text)
  return parsed.ok ? parsed.value : 0
}

// Campo marcado por la lectura IA: resalta el contenedor para que se revise.
const flagged = (fields: ConfidenceKey[] | undefined, key: ConfidenceKey) => (fields?.includes(key) ? 'rounded-lg bg-amber-50/70 p-2 ring-1 ring-amber-300 dark:bg-amber-400/10 dark:ring-amber-400/40' : undefined)

function SaveButtons({ confirmLabel }: { confirmLabel: string }) {
  const { pending } = useFormStatus()
  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <Button type="submit" name="intent" value="save" variant="outline" disabled={pending}>
        Guardar borrador
      </Button>
      <Button type="submit" name="intent" value="confirm" disabled={pending}>
        {pending ? 'Guardando…' : confirmLabel}
      </Button>
    </div>
  )
}

export function ExpenseForm({ mode, id, defaults, suppliers, categories, readOnly = false, warnings = [], warnedFields, aiTotal }: ExpenseFormProps) {
  const action = mode === 'create' ? createExpense : saveExpense
  const [state, formAction] = useActionState<ExpenseFormState, FormData>(action, null)
  const formRef = useRef<HTMLFormElement>(null)
  useUnsavedChanges(formRef)
  useFocusFirstInvalid(formRef, state?.fieldErrors)
  useActionFeedback(state)

  const [values, setValues] = useState<Values>({
    supplierId: defaults.supplierId,
    supplierName: defaults.supplierName,
    supplierNif: defaults.supplierNif,
    invoiceNumber: defaults.invoiceNumber,
    issueDate: defaults.issueDate,
    operationDate: defaults.operationDate,
    dueDate: defaults.dueDate,
    description: defaults.description,
    categoryId: defaults.categoryId,
    irpfRate: defaults.irpfRate,
    irpfAmount: defaults.irpfAmount,
    total: defaults.total,
  })
  const [vatDeductible, setVatDeductible] = useState(defaults.vatDeductible)
  const [lines, setLines] = useState<ExpenseLineDefaults[]>(defaults.lines)
  const [nextKey, setNextKey] = useState(() => defaults.lines.length + 1)

  const set = (name: keyof Values) => (value: string) => setValues((current) => ({ ...current, [name]: value }))
  const setLine = (key: string, name: keyof Omit<ExpenseLineDefaults, 'key'>, value: string) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, [name]: value } : line)))
  const addLine = () => {
    setLines((current) => [...current, { key: `new-${nextKey}`, ...NEW_LINE }])
    setNextKey((value) => value + 1)
  }
  const removeLine = (key: string) => setLines((current) => current.filter((line) => line.key !== key))

  // Lo que se enviaría: los mismos campos que lee el servidor. Sirve para avisar de lo que falta en directo.
  const readValue = (name: string): string => {
    if (name === 'tax_lines') {
      return JSON.stringify(
        lines.map((line) => ({
          vat_rate: line.vatRate,
          base: line.base,
          vat_amount: line.vatAmount,
          surcharge_rate: line.surchargeRate,
          surcharge_amount: line.surchargeAmount,
        }))
      )
    }
    if (name === 'vat_deductible') return vatDeductible ? 'on' : ''
    const key = name.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()) as keyof Values
    return values[key] ?? ''
  }

  const parsed = validateExpenseValues(readValue)
  const problems = parsed.success ? confirmProblems(parsed.data) : []
  const preview = useMemo(() => {
    const sums = sumLines(
      lines.map((line) => ({ base: numberOf(line.base), vatAmount: numberOf(line.vatAmount), surchargeAmount: numberOf(line.surchargeAmount) }))
    )
    const calculated = fromCents(sums.base + sums.vat + sums.surcharge - cents(numberOf(values.irpfAmount)))
    return { base: fromCents(sums.base), vat: fromCents(sums.vat), surcharge: fromCents(sums.surcharge), calculated }
  }, [lines, values.irpfAmount])
  const typedTotal = parseDecimal(values.total)

  const fieldError = (name: string) => state?.fieldErrors?.[name]
  const supplierOptions: SelectOption[] = [{ value: '', label: 'Sin proveedor de la lista' }, ...suppliers.map((s) => ({ value: s.id, label: s.label }))]
  const categoryOptions: SelectOption[] = [{ value: '', label: 'Sin categoría' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]
  const canCreateSupplier = !readOnly && mode === 'edit' && id && !values.supplierId && (values.supplierNif || values.supplierName)

  return (
    <form ref={formRef} action={formAction} className="space-y-6" noValidate>
      {id ? <input type="hidden" name="id" value={id} /> : null}
      <input type="hidden" name="tax_lines" value={readValue('tax_lines')} />

      <FormErrorSummary errors={state?.fieldErrors} labels={LABELS} />
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}

      {!readOnly && warnings.length > 0 ? (
        <Alert tone="warning">
          <div className="space-y-1">
            <p className="font-medium">La lectura necesita revisión</p>
            <ul className="list-disc pl-5">
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        </Alert>
      ) : null}

      {!readOnly && problems.length > 0 ? (
        <Alert tone="info">
          <div className="space-y-1">
            <p className="font-medium">Antes de confirmar</p>
            <ul className="list-disc pl-5">
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </div>
        </Alert>
      ) : null}

      <fieldset disabled={readOnly} className="contents">
        <FormSection title="Proveedor" description="Si el NIF coincide con un proveedor de la empresa, se sugiere automáticamente.">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className={cn('sm:col-span-2', flagged(warnedFields, 'supplier'))}>
              <SelectField
                id="supplier_id"
                name="supplier_id"
                label="Proveedor"
                options={supplierOptions}
                value={values.supplierId}
                onValueChange={set('supplierId')}
                errors={fieldError('supplier_id')}
                hint="Si eliges uno de la lista, se usan sus datos fiscales."
              />
            </div>
            <Field id="supplier_name" name="supplier_name" label="Nombre del proveedor" value={values.supplierName} onChange={(e) => set('supplierName')(e.target.value)} errors={fieldError('supplier_name')} className={flagged(warnedFields, 'supplier')} />
            <Field id="supplier_nif" name="supplier_nif" label="NIF del proveedor" value={values.supplierNif} onChange={(e) => set('supplierNif')(e.target.value)} errors={fieldError('supplier_nif')} autoComplete="off" hint="Sin espacios ni guiones: se guarda en mayúsculas." />
            {canCreateSupplier ? (
              <div className="sm:col-span-2">
                <CreateSupplierDialog expenseId={id} legalName={values.supplierName} nif={values.supplierNif} />
              </div>
            ) : null}
          </div>
        </FormSection>

        <FormSection title="Factura">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="invoice_number" name="invoice_number" label="Número de factura" value={values.invoiceNumber} onChange={(e) => set('invoiceNumber')(e.target.value)} errors={fieldError('invoice_number')} className={flagged(warnedFields, 'invoiceNumber')} />
            <SelectField id="category_id" name="category_id" label="Categoría" options={categoryOptions} value={values.categoryId} onValueChange={set('categoryId')} errors={fieldError('category_id')} />
            <DateField id="issue_date" name="issue_date" label="Fecha de emisión" value={values.issueDate} onChange={set('issueDate')} errors={fieldError('issue_date')} required className={flagged(warnedFields, 'issueDate')} />
            <DateField id="operation_date" name="operation_date" label="Fecha de operación" value={values.operationDate} onChange={set('operationDate')} errors={fieldError('operation_date')} />
            <DateField id="due_date" name="due_date" label="Fecha de vencimiento" value={values.dueDate} onChange={set('dueDate')} errors={fieldError('due_date')} />
            <Field id="description" name="description" label="Descripción" value={values.description} onChange={(e) => set('description')(e.target.value)} errors={fieldError('description')} className="sm:col-span-2" />
          </div>
        </FormSection>

        <FormSection title="Desglose de IVA" description="Una línea por tipo impositivo. La cuota se copia tal cual figura en la factura.">
          <div className={cn('space-y-3', flagged(warnedFields, 'taxLines'))}>
            {fieldError('tax_lines') ? <p className="text-sm text-destructive">{fieldError('tax_lines')?.[0]}</p> : null}
            {lines.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay líneas de IVA.</p> : null}
            {lines.map((line, index) => (
              <div key={line.key} className="grid grid-cols-2 gap-3 rounded-lg border border-border p-3 md:grid-cols-[repeat(5,minmax(0,1fr))_auto] md:items-end">
                <MoneyField id={`vat-rate-${line.key}`} label="IVA %" value={line.vatRate} onChange={(v) => setLine(line.key, 'vatRate', v)} maxDecimals={2} />
                <MoneyField id={`base-${line.key}`} label="Base" value={line.base} onChange={(v) => setLine(line.key, 'base', v)} maxDecimals={2} />
                <MoneyField id={`vat-amount-${line.key}`} label="Cuota IVA" value={line.vatAmount} onChange={(v) => setLine(line.key, 'vatAmount', v)} maxDecimals={2} />
                <MoneyField id={`surcharge-rate-${line.key}`} label="Recargo %" value={line.surchargeRate} onChange={(v) => setLine(line.key, 'surchargeRate', v)} maxDecimals={2} />
                <MoneyField id={`surcharge-amount-${line.key}`} label="Cuota recargo" value={line.surchargeAmount} onChange={(v) => setLine(line.key, 'surchargeAmount', v)} maxDecimals={2} />
                <Button type="button" variant="ghost" size="icon" onClick={() => removeLine(line.key)} aria-label={`Quitar la línea ${index + 1}`} className="text-muted-foreground hover:text-destructive">
                  <Trash2 aria-hidden />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" onClick={addLine} disabled={lines.length >= EXPENSE_MAX_LINES}>
              <Plus data-icon="inline-start" aria-hidden />
              Añadir línea de IVA
            </Button>
          </div>
        </FormSection>

        <FormSection title="Importes">
          <div className="grid gap-5 sm:grid-cols-3">
            <MoneyField id="irpf_rate" name="irpf_rate" label="Retención IRPF %" value={values.irpfRate} onChange={set('irpfRate')} maxDecimals={2} errors={fieldError('irpf_rate')} />
            <MoneyField id="irpf_amount" name="irpf_amount" label="Importe de retención" value={values.irpfAmount} onChange={set('irpfAmount')} errors={fieldError('irpf_amount')} />
            <MoneyField id="total" name="total" label="Total de la factura" value={values.total} onChange={set('total')} errors={fieldError('total')} className={flagged(warnedFields, 'total')} hint="Lo que figura a pagar." />
          </div>
          <div className="mt-5">
            <SwitchField id="vat_deductible" name="vat_deductible" label="IVA deducible" description="Si está desactivado, el IVA no computa en el libro de IVA soportado." checked={vatDeductible} onCheckedChange={setVatDeductible} />
          </div>
          <div className="mt-6">
            <SummaryGrid
              items={[
                { label: 'Base imponible', value: formatCurrency(preview.base) },
                { label: 'Cuota de IVA', value: formatCurrency(preview.vat) },
                { label: 'Recargo', value: formatCurrency(preview.surcharge) },
                { label: 'Total calculado', value: formatCurrency(preview.calculated) },
                ...(aiTotal !== undefined && aiTotal !== null ? [{ label: 'Total según la IA', value: formatCurrency(aiTotal) }] : []),
              ]}
            />
            {typedTotal.ok && Math.abs(cents(preview.calculated) - cents(typedTotal.value)) > 1 ? (
              <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">
                El total no coincide con el calculado ({formatCurrency(preview.calculated)}). Revísalo antes de confirmar.
              </p>
            ) : null}
          </div>
        </FormSection>
      </fieldset>

      {readOnly ? (
        <Card className="flex flex-col gap-3 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground">Gasto confirmado. Para editarlo, reábrelo.</p>
          <Button variant="outline" asChild>
            <Link href="/gastos">Volver al listado</Link>
          </Button>
        </Card>
      ) : (
        <div className="sticky bottom-0 z-10 -mx-4 border-t border-border bg-background/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:px-6">
          <SaveButtons confirmLabel="Confirmar gasto" />
        </div>
      )}
    </form>
  )
}
