'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Wand2 } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { inputClass } from '@/components/ui/field'
import { CustomerPicker } from '@/features/documents/components/pickers'
import type { CustomerHit } from '@/features/documents/actions'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly } from '@/lib/dates'
import { parseDecimal } from '@/lib/parse-decimal'
import { PAYMENT_METHODS, paymentStatusBadge } from '../status'
import { allocateFifo, unappliedOf, validateAllocations, type Allocation, type OpenInvoice } from '../allocation'
import { loadOpenInvoices, registerPayment } from '../actions'
import type { OpenInvoiceRow } from '../queries'
import { PaymentBadge } from './payment-badge'

type Props = {
  today: string
  initialCustomer: CustomerHit | null
  initialInvoices: OpenInvoiceRow[]
  // Factura simplificada sin cliente: el cobro sólo puede aplicarse a esa factura.
  singleWithoutCustomer: boolean
  // Importe a proponer (saldo de la factura cuando se cobra desde ella).
  initialAmount: number | null
  initialChecked: string | null
}

const toOpen = (row: OpenInvoiceRow): OpenInvoice => ({ id: row.id, dueDate: row.dueDate, issueDate: row.issueDate, pending: row.balance })

// Número de un campo de importe; vacío o inválido cuenta como cero.
function amountOf(text: string): number {
  const parsed = parseDecimal(text)
  return parsed.ok ? parsed.value : 0
}

const money = (value: number) => value.toFixed(2).replace('.', ',')

export function RegisterPaymentForm({ today, initialCustomer, initialInvoices, singleWithoutCustomer, initialAmount, initialChecked }: Props) {
  const [customer, setCustomer] = useState<CustomerHit | null>(initialCustomer)
  const [invoices, setInvoices] = useState<OpenInvoiceRow[]>(initialInvoices)
  const [checked, setChecked] = useState<Record<string, boolean>>(() =>
    initialChecked ? { [initialChecked]: true } : {}
  )
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    initialChecked && initialAmount !== null ? { [initialChecked]: money(initialAmount) } : {}
  )
  const [amount, setAmount] = useState<string>(initialAmount !== null ? money(initialAmount) : '')
  const [date, setDate] = useState(today)
  const [method, setMethod] = useState<string>('transfer')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [serverError, setServerError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const amountValue = amountOf(amount)
  const allocations: Allocation[] = invoices
    .filter((row) => checked[row.id])
    .map((row) => ({ document_id: row.id, amount: amountOf(amounts[row.id] ?? '') }))
    .filter((allocation) => allocation.amount > 0)
  const errors = validateAllocations({ amount: amountValue, allocations, invoices: invoices.map(toOpen) })
  const remainder = unappliedOf(amountValue, allocations)
  const canSubmit = !pending && amountValue > 0 && (customer !== null || singleWithoutCustomer) && errors.length === 0

  async function pickCustomer(next: CustomerHit | null) {
    setCustomer(next)
    setChecked({})
    setAmounts({})
    setServerError(null)
    if (!next) {
      setInvoices([])
      return
    }
    setInvoices(await loadOpenInvoices(next.id))
  }

  // Reparto automático FIFO: vencimiento más antiguo primero. Sustituye el reparto actual.
  function autoAllocate() {
    const { allocations: next } = allocateFifo(invoices.map(toOpen), amountValue)
    const nextChecked: Record<string, boolean> = {}
    const nextAmounts: Record<string, string> = {}
    for (const allocation of next) {
      nextChecked[allocation.document_id] = true
      nextAmounts[allocation.document_id] = money(allocation.amount)
    }
    setChecked(nextChecked)
    setAmounts(nextAmounts)
  }

  function toggle(row: OpenInvoiceRow, value: boolean) {
    setChecked((current) => ({ ...current, [row.id]: value }))
    if (value && !amounts[row.id]) setAmounts((current) => ({ ...current, [row.id]: money(row.balance) }))
  }

  function submit() {
    setServerError(null)
    startTransition(async () => {
      const result = await registerPayment({
        customer_id: customer?.id ?? null,
        payment_date: date,
        amount: amountValue,
        method,
        reference,
        notes,
        allocations,
      })
      if (!result.ok) setServerError(result.error)
    })
  }

  const noInvoices = customer !== null && invoices.length === 0
  return (
    <div className="space-y-6">
      <Card className="space-y-5 p-6">
        <div className="space-y-2">
          <span className="block text-sm font-medium text-foreground">{singleWithoutCustomer ? 'Cliente final (sin identificar)' : 'Cliente'}</span>
          {singleWithoutCustomer ? (
            <p className="text-sm text-muted-foreground">La factura simplificada no tiene cliente: el cobro sólo puede aplicarse a esa factura.</p>
          ) : (
            <CustomerPicker selected={customer} onSelect={(next) => void pickCustomer(next)} />
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
            Importe cobrado (€)
            <input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} className={inputClass} aria-invalid={amountValue <= 0} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
            Fecha del cobro
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
            Medio de pago
            <select value={method} onChange={(event) => setMethod(event.target.value)} className={inputClass}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
            Referencia
            <input value={reference} maxLength={120} onChange={(event) => setReference(event.target.value)} className={inputClass} placeholder="Nº de transferencia…" />
          </label>
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
          Notas
          <textarea rows={2} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} className={inputClass} />
        </label>
      </Card>

      {customer !== null || singleWithoutCustomer ? (
        <Card className="gap-0 space-y-4 overflow-hidden p-0">
          <div className="flex flex-col gap-3 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Facturas a las que aplica</h2>
              <p className="text-sm text-muted-foreground">Sólo facturas emitidas con saldo pendiente.</p>
            </div>
            {!singleWithoutCustomer && invoices.length > 0 ? (
              <Button variant="outline" size="sm" onClick={autoAllocate} disabled={amountValue <= 0}>
                <Wand2 data-icon="inline-start" aria-hidden />
                Repartir automáticamente
              </Button>
            ) : null}
          </div>

          {noInvoices ? (
            <p className="p-5 text-sm text-muted-foreground">Este cliente no tiene facturas pendientes. El cobro quedará como saldo a favor.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col" className="w-10" aria-label="Aplicar" />
                    <TableHead scope="col">Factura</TableHead>
                    <TableHead scope="col">Emisión</TableHead>
                    <TableHead scope="col">Vencimiento</TableHead>
                    <TableHead scope="col" className="text-right">Pendiente</TableHead>
                    <TableHead scope="col">Estado</TableHead>
                    <TableHead scope="col" className="text-right">Importe aplicado (€)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <Checkbox checked={!!checked[row.id]} onCheckedChange={(value) => toggle(row, value === true)} aria-label={`Aplicar a ${row.fullNumber ?? 'factura'}`} />
                      </TableCell>
                      <TableCell className="num font-medium">
                        <Link href={`/facturas/${row.id}`} className="underline-offset-4 hover:underline">
                          {row.fullNumber ?? 'Sin número'}
                        </Link>
                      </TableCell>
                      <TableCell className="num text-muted-foreground">{row.issueDate ? formatDateOnly(row.issueDate) : '—'}</TableCell>
                      <TableCell className="num text-muted-foreground">{row.dueDate ? formatDateOnly(row.dueDate) : 'Sin vencimiento'}</TableCell>
                      <TableCell className="num text-right">{formatCurrency(row.balance)}</TableCell>
                      <TableCell>
                        <PaymentBadge info={paymentStatusBadge(row.paymentStatus)} />
                      </TableCell>
                      <TableCell className="text-right">
                        <input
                          inputMode="decimal"
                          aria-label={`Importe a aplicar a ${row.fullNumber ?? 'la factura'}`}
                          disabled={!checked[row.id]}
                          value={amounts[row.id] ?? ''}
                          onChange={(event) => setAmounts((current) => ({ ...current, [row.id]: event.target.value }))}
                          className={`${inputClass} w-28 text-right`}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <div className="space-y-2 border-t border-border p-5 text-sm">
            <p className="text-foreground">
              Repartido: <span className="num font-medium">{formatCurrency(amountValue - remainder)}</span> de{' '}
              <span className="num">{formatCurrency(amountValue)}</span>
            </p>
            {remainder > 0 ? (
              <Alert tone="info">Pendiente de aplicar: {formatCurrency(remainder)}. Quedará como saldo a favor del cliente.</Alert>
            ) : null}
            {errors.map((message) => (
              <Alert key={message} tone="error">
                {message}
              </Alert>
            ))}
          </div>
        </Card>
      ) : (
        <Alert tone="info">Selecciona un cliente para ver sus facturas pendientes.</Alert>
      )}

      {serverError ? <Alert tone="error">{serverError}</Alert> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <Button variant="ghost" asChild>
          <Link href="/cobros">Cancelar</Link>
        </Button>
        <Button onClick={submit} disabled={!canSubmit}>
          {pending ? 'Registrando…' : 'Registrar cobro'}
        </Button>
      </div>
    </div>
  )
}
