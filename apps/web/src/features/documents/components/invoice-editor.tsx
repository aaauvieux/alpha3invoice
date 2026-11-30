'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { inputClass } from '@/components/ui/field'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly, todayInMadrid } from '@/lib/dates'
import { parseDecimal } from '@/lib/parse-decimal'
import { deleteDraft, duplicateInvoice, issueInvoice, saveDraft, type CustomerHit, type DbTotals, type ProductHit } from '../actions'
import { MAX_LINES } from '../schema'
import { documentHref, requiresCustomer, type DocKind } from '../kinds'
import { isRectificationCode, RECTIFICATION_OPTIONS, REASON_MAX, SIMPLIFIED_RECTIFICATION_LABEL, validateReason } from '../rectification'
const SIMPLIFIED_RECTIFICATION_HELP = 'Rectificativa de factura simplificada.'
import { computeTotals, sameTotals, type LineInput } from '../totals'
import { exceedsLimit, FULL_INVOICE_HINT, formatEurosWhole, issueBlockers, ivaIncluidoOf, limitMessage } from '../simplified'
import { effectiveTerms } from '../../payments/due-date'
import { CustomerPicker, ProductPicker } from './pickers'

export type EditorLine = {
  key: string
  id: string | null
  product_id: string | null
  description: string
  quantity: string
  unit_price: string
  discount_pct: string
  vat_rate: string
  surcharge_rate: string
}

export type EditorHeader = {
  customer: CustomerHit | null
  // Facturas: F1/F2. Rectificativas: R1–R5. Presupuestos y albaranes: vacío.
  invoice_type: string
  operation_date: string
  // Facturas: vencimiento. Presupuestos: "Válido hasta".
  due_date: string
  discount_pct: string
  irpf_rate: string
  notes: string
  // Sólo rectificativas: motivo obligatorio.
  reason: string
}

// Factura rectificada (sólo rectificativas): cabecera de referencia y cliente bloqueado.
export type RectifiedInfo = {
  fullNumber: string | null
  issueDate: string | null
  customerName: string | null
  // F1/F2 de la original: si es F2 la rectificación es R5 fija.
  invoiceType: string | null
}

type InvoiceTypeValue = 'F1' | 'F2'

// Texto del botón y del diálogo de emisión según el tipo de documento.
function emitLabel(kind: DocKind): string {
  return { invoice: 'Emitir factura', credit_note: 'Emitir rectificativa', quote: 'Emitir presupuesto', delivery_note: 'Emitir albarán' }[kind]
}

export type RateOption = { id: string; label: string; rate: number }

export type ServerTotals = {
  totals: DbTotals
  breakdown: { vat_rate: number; surcharge_rate: number; base: number; vat_amount: number; surcharge_amount: number }[]
}

type InvoiceEditorProps = {
  kind: DocKind
  rectified: RectifiedInfo | null
  documentId: string | null
  header: EditorHeader
  lines: EditorLine[]
  vatRates: RateOption[]
  surchargeRates: RateOption[]
  serverTotals: ServerTotals | null
  initialSurcharge: boolean
  // IVA por defecto del tenant: se usa en las líneas nuevas si existe entre los tipos activos.
  defaultVatRate: number
  // Límite de factura simplificada (IVA incluido) de la empresa: 400 o 3000 €.
  simplifiedLimit: number
  // Condiciones de pago por defecto de la empresa (días).
  defaultPaymentTermsDays: number
}

let keySeed = 0
const newKey = () => `line-${++keySeed}`

// Texto numérico del usuario a número; vacío o inválido cuenta como cero.
function numberOrZero(text: string): number {
  const parsed = parseDecimal(text)
  return parsed.ok ? parsed.value : 0
}

function editorDetailPath(kind: DocKind, id: string): string {
  return documentHref(kind, id)
}

function editorSavedFlash(kind: DocKind): string {
  return { invoice: 'factura-guardada', credit_note: 'rectificativa-guardada', quote: 'presupuesto-guardado', delivery_note: 'albaran-guardado' }[kind]
}

// Bloqueos de emisión de presupuestos, albaranes y rectificativas.
function kindBlockers(
  kind: DocKind,
  customerId: string | null,
  rectificationType: string,
  reason: string
): { message: string }[] {
  const blocks: { message: string }[] = []
  if (requiresCustomer(kind, null) && !customerId) blocks.push({ message: 'Selecciona un cliente antes de emitir.' })
  if (kind === 'credit_note') {
    if (!isRectificationCode(rectificationType)) blocks.push({ message: 'Elige el tipo de rectificación.' })
    const reasonError = validateReason(reason)
    if (reasonError) blocks.push({ message: reasonError })
  }
  return blocks
}

function decimalText(value: number): string {
  return String(value).replace('.', ',')
}

export function emptyLine(vatDefault: string): EditorLine {
  return {
    key: newKey(),
    id: null,
    product_id: null,
    description: '',
    quantity: '1',
    unit_price: '',
    discount_pct: '0',
    vat_rate: vatDefault,
    surcharge_rate: '0',
  }
}

export function lineFromProduct(product: ProductHit): EditorLine {
  return {
    key: newKey(),
    id: null,
    product_id: product.id,
    description: product.name,
    quantity: '1',
    unit_price: decimalText(product.unit_price),
    discount_pct: decimalText(product.discount_pct),
    vat_rate: decimalText(product.vat_rate),
    surcharge_rate: '0',
  }
}

// Cantidad con signo menos sólo en rectificativas (allowNegative).
function signedQuantity(text: string, allowNegative: boolean): { ok: boolean; value: number } {
  const trimmed = text.trim()
  if (allowNegative && trimmed.startsWith('-')) {
    const parsed = parseDecimal(trimmed.slice(1))
    return parsed.ok ? { ok: true, value: -parsed.value } : { ok: false, value: 0 }
  }
  const parsed = parseDecimal(text)
  return parsed.ok ? { ok: true, value: parsed.value } : { ok: false, value: 0 }
}

// Convierte las líneas del editor a números para la vista previa. Lista de líneas inválidas.
// Cantidad 0 sólo en líneas de encabezado (precio 0). Negativas sólo en rectificativas.
function previewInputs(lines: EditorLine[], allowNegative: boolean): { inputs: LineInput[]; invalid: number[] } {
  const inputs: LineInput[] = []
  const invalid: number[] = []
  lines.forEach((line, index) => {
    const quantity = signedQuantity(line.quantity, allowNegative)
    const price = parseDecimal(line.unit_price)
    const discount = line.discount_pct.trim() === '' ? { ok: true as const, value: 0 } : parseDecimal(line.discount_pct)
    const vat = parseDecimal(line.vat_rate)
    const surcharge = line.surcharge_rate.trim() === '' ? { ok: true as const, value: 0 } : parseDecimal(line.surcharge_rate)
    const priceOk = price.ok ? price.value : 0
    const badQuantity =
      !quantity.ok ||
      (quantity.value === 0 && priceOk !== 0) ||
      (quantity.value < 0 && !allowNegative) ||
      (quantity.value === 0 && priceOk === 0 && !line.description.trim())
    if (!quantity.ok || !price.ok || !discount.ok || !vat.ok || !surcharge.ok || badQuantity) {
      invalid.push(index)
      return
    }
    inputs.push({
      quantity: quantity.value,
      unit_price: price.value,
      discount_pct: discount.value,
      vat_rate: vat.value,
      surcharge_rate: surcharge.value,
    })
  })
  return { inputs, invalid }
}

export function InvoiceEditor(props: InvoiceEditorProps) {
  const router = useRouter()
  const vatFallback = props.vatRates.find((rate) => rate.rate === props.defaultVatRate) ?? props.vatRates[0]
  const vatDefault = vatFallback ? decimalText(vatFallback.rate) : '21'

  const [documentId, setDocumentId] = useState<string | null>(props.documentId)
  const [header, setHeader] = useState<EditorHeader>(props.header)
  const [lines, setLines] = useState<EditorLine[]>(props.lines)
  const [showSurcharge, setShowSurcharge] = useState(props.initialSurcharge)
  const [serverTotals, setServerTotals] = useState<ServerTotals | null>(props.serverTotals)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})
  const [message, setMessage] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null)
  const [busy, setBusy] = useState<'save' | 'issue' | 'delete' | 'duplicate' | null>(null)

  const [issueOpen, setIssueOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [issueDate, setIssueDate] = useState(todayInMadrid())
  const [issueError, setIssueError] = useState<string | null>(null)

  const preview = useMemo(() => {
    const { inputs, invalid } = previewInputs(lines, props.kind === 'credit_note')
    if (invalid.length > 0) return { totals: null, invalid }
    const totals = computeTotals({
      lines: inputs,
      headerDiscountPct: numberOrZero(header.discount_pct),
      irpfRate: numberOrZero(header.irpf_rate),
    })
    return { totals, invalid }
  }, [lines, header.discount_pct, header.irpf_rate, props.kind])

  const isDraftSaved = documentId !== null
  // Pista del vencimiento: si se deja vacío, se calcula al emitir con las condiciones del cliente o de la empresa.
  const termsDays = effectiveTerms(header.customer?.payment_terms_days ?? null, props.defaultPaymentTermsDays)
  const termsSource = header.customer?.payment_terms_days != null ? 'condiciones del cliente' : 'condiciones de la empresa'
  const termsText = termsDays === 0 ? 'al contado' : `a ${termsDays} días`
  const dueHint =
    props.kind === 'quote'
      ? 'Por defecto, 30 días desde hoy. Pasada esta fecha el presupuesto caduca.'
      : props.kind === 'invoice'
        ? header.due_date
          ? `Fecha manual. Si la borras, se calcula ${termsText} de la emisión (${termsSource}).`
          : `Si lo dejas vacío, se calcula al emitir ${termsText} de la emisión (${termsSource}).`
        : undefined
  // IVA incluido de la vista previa (sin IRPF). null mientras las líneas estén incompletas.
  const ivaIncluido = preview.totals
    ? ivaIncluidoOf({
        taxBase: preview.totals.taxBase,
        vatTotal: preview.totals.vatTotal,
        surchargeTotal: preview.totals.surchargeTotal,
      })
    : null
  // Motivos por los que no se puede emitir todavía (la BD también valida).
  const blockers: { message: string }[] =
    props.kind === 'invoice'
      ? issueBlockers({
          invoiceType: header.invoice_type === 'F2' ? 'F2' : 'F1',
          customerId: header.customer?.id ?? null,
          ivaIncluido,
          limit: props.simplifiedLimit,
        })
      : kindBlockers(props.kind, header.customer?.id ?? null, header.invoice_type, header.reason)
  const simplifiedOverLimit =
    header.invoice_type === 'F2' && ivaIncluido !== null && exceedsLimit(ivaIncluido, props.simplifiedLimit)
  const mismatch =
    serverTotals !== null && preview.totals !== null && !sameTotals(serverTotals.totals, preview.totals)

  function updateLine(key: string, patch: Partial<EditorLine>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  }

  function moveLine(index: number, direction: -1 | 1) {
    setLines((current) => {
      const target = index + direction
      if (target < 0 || target >= current.length) return current
      const next = [...current]
      const [moved] = next.splice(index, 1)
      if (moved) next.splice(target, 0, moved)
      return next
    })
  }

  function removeLine(key: string) {
    setLines((current) => current.filter((line) => line.key !== key))
  }

  function toggleSurcharge(checked: boolean) {
    setShowSurcharge(checked)
    if (!checked) setLines((current) => current.map((line) => ({ ...line, surcharge_rate: '0' })))
  }

  function payload() {
    return {
      kind: props.kind,
      id: documentId,
      customer_id: header.customer?.id ?? null,
      // Facturas: F1/F2. Rectificativas: R1–R5. Presupuestos y albaranes: sin tipo de factura.
      invoice_type: props.kind === 'invoice' || props.kind === 'credit_note' ? header.invoice_type : null,
      operation_date: header.operation_date || null,
      due_date: header.due_date || null,
      discount_pct: header.discount_pct,
      irpf_rate: header.irpf_rate,
      notes: header.notes,
      rectification_reason: props.kind === 'credit_note' ? header.reason : null,
      lines: lines.map((line) => ({
        id: line.id,
        product_id: line.product_id,
        description: line.description,
        quantity: line.quantity,
        unit_price: line.unit_price,
        discount_pct: line.discount_pct,
        vat_rate: line.vat_rate,
        surcharge_rate: line.surcharge_rate,
      })),
    }
  }

  // Guarda el borrador. Devuelve el id o null si hubo error (ya mostrado en pantalla).
  async function save(): Promise<string | null> {
    setBusy('save')
    setMessage(null)
    const result = await saveDraft(payload())
    setBusy(null)

    if (!result.ok) {
      setFieldErrors(result.fieldErrors ?? {})
      setMessage({ tone: 'error', text: result.error })
      return null
    }

    setFieldErrors({})
    setDocumentId(result.id)
    setServerTotals({ totals: result.totals, breakdown: result.breakdown })
    if (result.isNew) {
      router.replace(`${editorDetailPath(props.kind, result.id)}?flash=${editorSavedFlash(props.kind)}`)
    }
    setMessage({ tone: 'success', text: 'Borrador guardado.' })
    return result.id
  }

  async function handleIssue() {
    setIssueError(null)
    setBusy('issue')
    const id = await save()
    if (!id) {
      setBusy(null)
      setIssueError('Corrige los errores del borrador antes de emitir.')
      return
    }
    const result = await issueInvoice({ id, issue_date: issueDate })
    setBusy(null)
    if (!result.ok) setIssueError(result.error)
  }

  async function handleDelete() {
    if (!documentId) return
    setBusy('delete')
    const result = await deleteDraft(documentId)
    setBusy(null)
    if (!result.ok) setMessage({ tone: 'error', text: result.error })
  }

  async function handleDuplicate() {
    if (!documentId) return
    setBusy('duplicate')
    const result = await duplicateInvoice(documentId)
    setBusy(null)
    if (!result.ok) setMessage({ tone: 'error', text: result.error })
  }

  const lineErrors = (index: number, field: string) => fieldErrors[`lines.${index}.${field}`]?.[0]
  const headerError = (field: string) => fieldErrors[field]?.[0]

  return (
    <div className="space-y-8">
      {message ? <Alert tone={message.tone === 'success' ? 'success' : message.tone === 'error' ? 'error' : 'info'}>{message.text}</Alert> : null}

      {props.kind === 'invoice' ? (
        <TypeSelector
          value={header.invoice_type}
          onChange={(value) => setHeader((h) => ({ ...h, invoice_type: value }))}
          error={headerError('invoice_type')}
        />
      ) : null}

      {props.kind === 'credit_note' ? (
        <RectificationPanel
          rectified={props.rectified}
          type={header.invoice_type}
          onType={(value) => setHeader((h) => ({ ...h, invoice_type: value }))}
          reason={header.reason}
          onReason={(value) => setHeader((h) => ({ ...h, reason: value }))}
          typeError={headerError('invoice_type')}
          reasonError={headerError('rectification_reason')}
        />
      ) : null}

      {simplifiedOverLimit ? (
        <div role="alert" className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100">
          <p>{limitMessage(props.simplifiedLimit)}</p>
          <Button variant="outline" size="sm" onClick={() => setHeader((h) => ({ ...h, invoice_type: 'F1' }))}>
            Convertir en factura completa
          </Button>
        </div>
      ) : null}

      <Section title="Cabecera">
        <div className="space-y-1.5 sm:col-span-2">
          {props.kind === 'credit_note' && props.rectified ? (
            <>
              <span className="block text-sm font-medium text-zinc-800">Cliente</span>
              <p className="rounded-lg bg-muted px-3 py-2 text-sm text-foreground">
                {props.rectified.customerName ?? 'Cliente final (sin identificar)'}
              </p>
              <p className="text-sm text-muted-foreground">Es el mismo cliente de la factura rectificada.</p>
            </>
          ) : (
            <>
              <span className="block text-sm font-medium text-zinc-800">
                {props.kind === 'invoice' && header.invoice_type === 'F2' ? 'Cliente (opcional)' : 'Cliente'}
              </span>
              <CustomerPicker
                selected={header.customer}
                onSelect={(customer) => setHeader((h) => ({ ...h, customer }))}
                error={headerError('customer_id')}
              />
              {props.kind === 'invoice' && header.invoice_type === 'F2' && !header.customer ? (
                <p className="rounded-lg bg-muted px-3 py-2 text-sm text-foreground">Cliente final (sin identificar)</p>
              ) : null}
              <p className="text-sm text-zinc-500">
                ¿Cliente nuevo?{' '}
                <Link href="/clientes/nuevo" className="font-medium text-zinc-900 underline-offset-4 hover:underline dark:text-zinc-100">
                  Crear cliente
                </Link>
              </p>
            </>
          )}
        </div>
        <DateField
          id="operation_date"
          label="Fecha de operación"
          value={header.operation_date}
          onChange={(value) => setHeader((h) => ({ ...h, operation_date: value }))}
          error={headerError('operation_date')}
          hint="Opcional. La fecha de emisión se elige al emitir."
        />
        {props.kind !== 'credit_note' ? (
          <DateField
            id="due_date"
            label={props.kind === 'quote' ? 'Válido hasta' : 'Vencimiento'}
            value={header.due_date}
            onChange={(value) => setHeader((h) => ({ ...h, due_date: value }))}
            error={headerError('due_date')}
            hint={dueHint}
          />
        ) : null}
        <NumberField
          id="header_discount"
          label="Descuento general (%)"
          value={header.discount_pct}
          onChange={(value) => setHeader((h) => ({ ...h, discount_pct: value }))}
          error={headerError('discount_pct')}
        />
        <NumberField
          id="irpf_rate"
          label="Retención IRPF (%)"
          value={header.irpf_rate}
          onChange={(value) => setHeader((h) => ({ ...h, irpf_rate: value }))}
          error={headerError('irpf_rate')}
          hint="Por defecto, la de tu configuración si eres profesional."
        />
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="notes" className="block text-sm font-medium text-zinc-800">
            Notas
          </label>
          <textarea
            id="notes"
            rows={2}
            maxLength={2000}
            value={header.notes}
            onChange={(event) => setHeader((h) => ({ ...h, notes: event.target.value }))}
            className={inputClass}
          />
          {headerError('notes') ? <p className="text-sm text-red-700">{headerError('notes')}</p> : null}
        </div>
      </Section>

      <Section title="Líneas">
        <div className="space-y-4 sm:col-span-2">
          <div className="grid gap-4 md:grid-cols-2">
            <ProductPicker
              onPick={(product) => setLines((current) => [...current, lineFromProduct(product)])}
            />
            <div>
              <button
                type="button"
                onClick={() => setLines((current) => [...current, emptyLine(vatDefault)])}
                disabled={lines.length >= MAX_LINES}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
              >
                <Plus className="size-4" aria-hidden />
                Añadir línea libre
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-zinc-700">
            <input
              type="checkbox"
              checked={showSurcharge}
              onChange={(event) => toggleSurcharge(event.target.checked)}
              className="size-4 accent-zinc-900"
            />
            Recargo de equivalencia
          </label>

          {lines.length === 0 ? (
            <p className="rounded-lg border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500">
              Añade productos o líneas libres para calcular el total.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-zinc-200">
              <table className="min-w-full divide-y divide-zinc-200 text-sm">
                <thead className="bg-zinc-50 text-left text-xs font-medium text-zinc-500">
                  <tr>
                    <th className="px-2 py-2.5">#</th>
                    <th className="px-2 py-2.5">Descripción</th>
                    <th className="px-2 py-2.5 text-right">Cant.</th>
                    <th className="px-2 py-2.5 text-right">Precio</th>
                    <th className="px-2 py-2.5 text-right">Dto. %</th>
                    <th className="px-2 py-2.5">IVA</th>
                    {showSurcharge ? <th className="px-2 py-2.5">Recargo</th> : null}
                    <th className="px-2 py-2.5 text-right">Base</th>
                    <th className="px-2 py-2.5"><span className="sr-only">Acciones</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {lines.map((line, index) => {
                    const base = preview.totals?.lineBases[index]
                    return (
                      <tr key={line.key} className={line.quantity === "0" && line.unit_price === "0" ? "align-top bg-muted/60" : "align-top"}>
                        <td className="px-2 py-2 pt-3 text-zinc-500">{index + 1}</td>
                        <td className="min-w-56 px-2 py-2">
                          <input
                            value={line.description}
                            onChange={(event) => updateLine(line.key, { description: event.target.value })}
                            aria-label={`Descripción línea ${index + 1}`}
                            aria-invalid={Boolean(lineErrors(index, 'description'))}
                            className={`${inputClass}${line.quantity === "0" && line.unit_price === "0" ? " font-semibold" : ""}`}
                          />
                          {lineErrors(index, 'description') ? <CellError text={lineErrors(index, 'description')} /> : null}
                        </td>
                        <td className="w-24 px-2 py-2">
                          <NumberCell label={`Cantidad línea ${index + 1}`} value={line.quantity} onChange={(v) => updateLine(line.key, { quantity: v })} error={lineErrors(index, 'quantity')} />
                        </td>
                        <td className="w-28 px-2 py-2">
                          <NumberCell label={`Precio línea ${index + 1}`} value={line.unit_price} onChange={(v) => updateLine(line.key, { unit_price: v })} error={lineErrors(index, 'unit_price')} />
                        </td>
                        <td className="w-24 px-2 py-2">
                          <NumberCell label={`Descuento línea ${index + 1}`} value={line.discount_pct} onChange={(v) => updateLine(line.key, { discount_pct: v })} error={lineErrors(index, 'discount_pct')} />
                        </td>
                        <td className="w-32 px-2 py-2">
                          <select
                            value={line.vat_rate}
                            onChange={(event) => updateLine(line.key, { vat_rate: event.target.value })}
                            aria-label={`IVA línea ${index + 1}`}
                            className={inputClass}
                          >
                            {rateOptions(props.vatRates, line.vat_rate).map((option) => (
                              <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                          </select>
                        </td>
                        {showSurcharge ? (
                          <td className="w-32 px-2 py-2">
                            <select
                              value={line.surcharge_rate}
                              onChange={(event) => updateLine(line.key, { surcharge_rate: event.target.value })}
                              aria-label={`Recargo línea ${index + 1}`}
                              className={inputClass}
                            >
                              {rateOptions([{ id: 'zero', label: 'Sin recargo', rate: 0 }, ...props.surchargeRates], line.surcharge_rate).map((option) => (
                                <option key={option.value} value={option.value}>{option.label}</option>
                              ))}
                            </select>
                          </td>
                        ) : null}
                        <td className="whitespace-nowrap px-2 py-2 pt-3 text-right tabular-nums text-zinc-800">
                          {base === undefined ? '—' : formatCurrency(base)}
                        </td>
                        <td className="whitespace-nowrap px-2 py-2 pt-2">
                          <div className="flex items-center gap-0.5">
                            <IconButton label="Subir línea" onClick={() => moveLine(index, -1)} disabled={index === 0}>
                              <ArrowUp className="size-4" aria-hidden />
                            </IconButton>
                            <IconButton label="Bajar línea" onClick={() => moveLine(index, 1)} disabled={index === lines.length - 1}>
                              <ArrowDown className="size-4" aria-hidden />
                            </IconButton>
                            <IconButton label="Quitar línea" onClick={() => removeLine(line.key)}>
                              <Trash2 className="size-4" aria-hidden />
                            </IconButton>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          {preview.invalid.length > 0 ? (
            <p className="text-sm text-amber-700">
              Hay {preview.invalid.length === 1 ? 'una línea incompleta' : `${preview.invalid.length} líneas incompletas`}: los totales se actualizarán cuando estén completas.
            </p>
          ) : null}
        </div>
      </Section>

      {props.kind === 'invoice' && header.invoice_type === 'F2' ? (
        <p className="text-sm text-muted-foreground">
          Límite de esta empresa: {formatEurosWhole(props.simplifiedLimit)} con IVA incluido. {FULL_INVOICE_HINT}
        </p>
      ) : null}

      <TotalsPanel
        preview={preview.totals}
        serverTotals={serverTotals}
        mismatch={mismatch}
        irpfRate={numberOrZero(header.irpf_rate)}
      />

      <div className="flex flex-col gap-3 border-t border-zinc-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {isDraftSaved ? (
            <>
              <button
                type="button"
                onClick={() => void handleDuplicate()}
                disabled={busy !== null}
                className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50"
              >
                <Copy className="size-4" aria-hidden />
                Duplicar
              </button>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                disabled={busy !== null}
                className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 className="size-4" aria-hidden />
                Eliminar borrador
              </button>
            </>
          ) : null}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => void save()}
            disabled={busy !== null}
            className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
          >
            {busy === 'save' ? 'Guardando…' : 'Guardar borrador'}
          </button>
          <button
            type="button"
            onClick={() => {
              setIssueError(null)
              setIssueOpen(true)
            }}
            disabled={busy !== null || blockers.length > 0}
            aria-describedby={blockers.length > 0 ? 'issue-blocker' : undefined}
            className="inline-flex items-center justify-center rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {emitLabel(props.kind)}
          </button>
        </div>
      </div>
      {blockers.length > 0 ? (
        <p id="issue-blocker" className="text-sm text-amber-800 dark:text-amber-200">
          No se puede emitir todavía: {blockers[0]?.message}
        </p>
      ) : null}

      <Dialog open={issueOpen} onOpenChange={setIssueOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{emitLabel(props.kind)}</DialogTitle>
            <DialogDescription>
              Al emitir se asigna el número definitivo de la serie y la factura deja de ser editable. Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DateField id="issue_date" label="Fecha de emisión" value={issueDate} onChange={setIssueDate} />
          {issueError ? <Alert tone="error">{issueError}</Alert> : null}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancelar</Button>
            </DialogClose>
            <Button onClick={() => void handleIssue()} disabled={busy !== null}>
              {busy === 'issue' ? 'Emitiendo…' : 'Sí, emitir'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar el borrador?</AlertDialogTitle>
            <AlertDialogDescription>Se borrarán el borrador y sus líneas. Los documentos emitidos no se pueden eliminar.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <Button variant="destructive" onClick={() => void handleDelete()} disabled={busy !== null}>
              {busy === 'delete' ? 'Eliminando…' : 'Sí, eliminar'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function rateOptions(rates: RateOption[], current: string): { value: string; label: string }[] {
  const options = rates.map((rate) => ({ value: decimalText(rate.rate), label: rate.label }))
  if (current !== '' && !options.some((option) => option.value === current)) {
    options.push({ value: current, label: `${current.replace(',', '.')} %` })
  }
  return options
}

// Selector principal del tipo de factura: dos tarjetas de radio, navegables con teclado.
function TypeSelector({
  value,
  onChange,
  error,
}: {
  value: string
  onChange: (value: InvoiceTypeValue) => void
  error?: string
}) {
  const options: { value: InvoiceTypeValue; label: string; description: string }[] = [
    { value: 'F1', label: 'Completa (F1)', description: 'Para deducir el IVA. Requiere cliente con NIF.' },
    {
      value: 'F2',
      label: 'Simplificada (F2)',
      description: 'Sin identificar al cliente, dentro del límite de la empresa (IVA incluido).',
    },
  ]
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Tipo de factura</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer gap-3 rounded-xl border border-border bg-card p-4 has-checked:border-brand has-checked:bg-accent has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name="invoice_type"
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="mt-1 size-4 accent-brand"
            />
            <span className="min-w-0 space-y-1">
              <span className="block text-sm font-medium text-foreground">{option.label}</span>
              <span className="block text-sm text-muted-foreground">{option.description}</span>
            </span>
          </label>
        ))}
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </fieldset>
  )
}

function TotalsPanel({
  preview,
  serverTotals,
  mismatch,
  irpfRate,
}: {
  preview: ReturnType<typeof computeTotals> | null
  serverTotals: ServerTotals | null
  mismatch: boolean
  irpfRate: number
}) {
  const shown = preview
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-zinc-900">Desglose (vista previa)</h3>
        {shown ? (
          <>
            {shown.breakdown.length === 0 ? <p className="text-sm text-zinc-500">Sin líneas.</p> : null}
            <ul className="space-y-1.5 text-sm">
              {shown.breakdown.map((row) => (
                <li key={`${row.vat_rate}-${row.surcharge_rate}`} className="flex justify-between tabular-nums text-zinc-700">
                  <span>
                    Base {formatCurrency(row.base)} · IVA {row.vat_rate} %
                    {row.surcharge_rate > 0 ? ` · Recargo ${row.surcharge_rate} %` : ''}
                  </span>
                  <span>{formatCurrency(row.vat + row.surcharge)}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-zinc-500">Completa las líneas para ver el desglose.</p>
        )}
      </div>

      <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-zinc-900">Totales</h3>
        {shown ? (
          <dl className="space-y-2 text-sm">
            <TotalRow label="Base imponible" value={shown.taxBase} />
            <TotalRow label="IVA" value={shown.vatTotal} />
            {shown.surchargeTotal > 0 ? <TotalRow label="Recargo de equivalencia" value={shown.surchargeTotal} /> : null}
            {irpfRate > 0 ? <TotalRow label={`Retención IRPF (${irpfRate} %)`} value={-shown.irpfAmount} /> : null}
            <div className="flex justify-between border-t border-zinc-200 pt-3 text-base font-semibold text-zinc-900">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatCurrency(shown.total)}</dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm text-zinc-500">Pendiente de líneas completas.</p>
        )}

        {serverTotals ? (
          <div className="space-y-2 rounded-lg bg-zinc-50 p-3 text-sm">
            <p className="font-medium text-zinc-900">Guardado en base de datos: {formatCurrency(serverTotals.totals.total)}</p>
            {mismatch ? (
              <p className="text-amber-700">
                La base de datos calcula otro total que la vista previa. Se muestran los valores guardados.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function TotalRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between tabular-nums text-zinc-700">
      <dt>{label}</dt>
      <dd>{formatCurrency(value)}</dd>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-4 text-sm font-semibold text-zinc-900">{title}</legend>
      <div className="grid gap-5 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

function DateField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: string
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-zinc-800">{label}</label>
      <input id={id} type="date" value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={Boolean(error)} className={inputClass} />
      {error ? <p className="text-sm text-red-700">{error}</p> : hint ? <p className="text-sm text-zinc-500">{hint}</p> : null}
    </div>
  )
}

function NumberField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: string
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-zinc-800">{label}</label>
      <input id={id} inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={Boolean(error)} className={inputClass} />
      {error ? <p className="text-sm text-red-700">{error}</p> : hint ? <p className="text-sm text-zinc-500">{hint}</p> : null}
    </div>
  )
}

function NumberCell({
  label,
  value,
  onChange,
  error,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
}) {
  return (
    <>
      <input
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        aria-invalid={Boolean(error)}
        className={`${inputClass} text-right tabular-nums`}
      />
      {error ? <CellError text={error} /> : null}
    </>
  )
}

function CellError({ text }: { text?: string }) {
  return <p className="mt-1 text-xs text-red-700">{text}</p>
}

function IconButton({
  label,
  onClick,
  disabled = false,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="inline-flex size-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-30"
    >
      {children}
    </button>
  )
}

// Cabecera de la rectificativa: referencia a la factura, tipo de rectificación y motivo obligatorio.
function RectificationPanel({
  rectified,
  type,
  onType,
  reason,
  onReason,
  typeError,
  reasonError,
}: {
  rectified: RectifiedInfo | null
  type: string
  onType: (value: string) => void
  reason: string
  onReason: (value: string) => void
  typeError?: string
  reasonError?: string
}) {
  const fixed = rectified?.invoiceType === 'F2'
  const selected = RECTIFICATION_OPTIONS.find((option) => option.value === type)
  const reference = rectified
    ? `Rectifica la factura ${rectified.fullNumber ?? 'sin número'} del ${rectified.issueDate ? formatDateOnly(rectified.issueDate, 'short') : 'sin fecha'}`
    : 'Rectificativa'
  return (
    <div className="space-y-4 rounded-xl border border-border bg-muted/40 p-5">
      <p className="text-sm font-medium text-foreground">{reference}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="rectification_type" className="block text-sm font-medium text-zinc-800 dark:text-zinc-100">
            Tipo de rectificación
          </label>
          {fixed ? (
            <p className="rounded-lg bg-card px-3 py-2 text-sm text-foreground">{SIMPLIFIED_RECTIFICATION_LABEL}</p>
          ) : (
            <select
              id="rectification_type"
              value={type}
              onChange={(event) => onType(event.target.value)}
              aria-invalid={Boolean(typeError)}
              className={inputClass}
            >
              <option value="">Elige un tipo…</option>
              {RECTIFICATION_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
          <p className="text-sm text-muted-foreground">
            {fixed ? SIMPLIFIED_RECTIFICATION_HELP : (selected?.help ?? 'Elige el motivo legal que corresponde.')}
          </p>
          {typeError ? <p className="text-sm text-destructive">{typeError}</p> : null}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="rectification_reason" className="block text-sm font-medium text-zinc-800 dark:text-zinc-100">
            Motivo
          </label>
          <textarea
            id="rectification_reason"
            rows={3}
            maxLength={REASON_MAX}
            value={reason}
            onChange={(event) => onReason(event.target.value)}
            aria-invalid={Boolean(reasonError)}
            className={inputClass}
          />
          <div className="flex justify-between gap-3 text-sm">
            {reasonError ? <p className="text-destructive">{reasonError}</p> : <span />}
            <p className="shrink-0 text-muted-foreground">
              {reason.length}/{REASON_MAX}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
