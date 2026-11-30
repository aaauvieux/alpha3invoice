'use client'

import { runAction } from '@/lib/action-feedback'
import { useEffect, useState, useTransition } from 'react'
import { Check, Copy, Link2 } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { SelectField } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { formatMoneyOnBlur } from '@/lib/money-input'
import { formatCurrency } from '@/lib/format'
import { parseDecimal } from '@/lib/parse-decimal'
import { allocateFifo, validateAllocations, type OpenInvoice, type Allocation } from '../allocation'
import { applyUnapplied, cancelPayment, createReceiptShareLink, loadOpenInvoices } from '../actions'
import type { OpenInvoiceRow } from '../queries'

type Props = {
  id: string
  customerId: string | null
  unapplied: number
  status: string
}

const toOpen = (row: OpenInvoiceRow): OpenInvoice => ({ id: row.id, dueDate: row.dueDate, issueDate: row.issueDate, pending: row.balance })

// Acciones del recibo: compartir, aplicar saldo a favor y anular (motivo obligatorio).
export function ReceiptActions({ id, customerId, unapplied, status }: Props) {
  const active = status === 'active'
  return (
    <div className="flex flex-wrap gap-2">
      <ShareReceipt id={id} />
      {active && unapplied > 0 && customerId ? <ApplyUnapplied id={id} customerId={customerId} unapplied={unapplied} /> : null}
      {active ? <CancelReceipt id={id} /> : null}
    </div>
  )
}

function ShareReceipt({ id }: { id: string }) {
  const [open, setOpen] = useState(false)
  const [days, setDays] = useState<7 | 30 | 90>(30)
  const [url, setUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function generate() {
    setError(null)
    setCopied(false)
    startTransition(async () => {
      const result = await runAction(() => createReceiptShareLink({ id, days }), 'Enlace generado.')
      if (result.ok) setUrl(result.url)
      else setError(result.error)
    })
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      setError('No se pudo copiar. Selecciona el enlace y cópialo a mano.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Link2 data-icon="inline-start" aria-hidden />
          Compartir
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Compartir recibo</DialogTitle>
          <DialogDescription>Genera un enlace temporal de descarga del recibo.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor="receipt-days" className="text-sm font-medium text-foreground">
              Validez
            </label>
            <SelectField
              id="receipt-days"
              label="Validez"
              value={String(days)}
              onValueChange={(value) => setDays(Number(value) as 7 | 30 | 90)}
              options={[
                { value: '7', label: '7 días' },
                { value: '30', label: '30 días' },
                { value: '90', label: '90 días' },
              ]}
            />
          </div>
          <Button onClick={generate} disabled={pending}>
            {pending ? 'Generando…' : 'Generar enlace'}
          </Button>
        </div>
        {url ? (
          <div className="flex gap-2">
            <Input readOnly value={url} aria-label="Enlace del recibo" onFocus={(event) => event.currentTarget.select()} className="flex-1" />
            <Button variant="outline" onClick={() => void copy(url)}>
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copied ? 'Copiado' : 'Copiar'}
            </Button>
          </div>
        ) : null}
        {error ? <Alert tone="error">{error}</Alert> : null}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cerrar</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Reparte el saldo a favor entre las facturas pendientes del cliente (FIFO, editable).
function ApplyUnapplied({ id, customerId, unapplied }: { id: string; customerId: string; unapplied: number }) {
  const [open, setOpen] = useState(false)
  const [invoices, setInvoices] = useState<OpenInvoiceRow[]>([])
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  // Carga las pendientes al abrir y propone el reparto automático.
  useEffect(() => {
    if (!open) return
    let cancelled = false
    void loadOpenInvoices(customerId).then((rows) => {
      if (cancelled) return
      setInvoices(rows)
      const { allocations } = allocateFifo(rows.map(toOpen), unapplied)
      const nextChecked: Record<string, boolean> = {}
      const nextAmounts: Record<string, string> = {}
      for (const allocation of allocations) {
        nextChecked[allocation.document_id] = true
        nextAmounts[allocation.document_id] = allocation.amount.toFixed(2).replace('.', ',')
      }
      setChecked(nextChecked)
      setAmounts(nextAmounts)
    })
    return () => {
      cancelled = true
    }
  }, [open, customerId, unapplied])

  const allocations: Allocation[] = invoices
    .filter((row) => checked[row.id])
    .map((row) => {
      const parsed = parseDecimal(amounts[row.id] ?? '')
      return { document_id: row.id, amount: parsed.ok ? parsed.value : 0 }
    })
    .filter((a) => a.amount > 0)
  const errors = validateAllocations({ amount: unapplied, allocations, invoices: invoices.map(toOpen) })
  const total = allocations.reduce((sum, a) => sum + a.amount, 0)

  function submit() {
    setError(null)
    startTransition(async () => {
      const result = await runAction(() => applyUnapplied({ paymentId: id, allocations }), 'Saldo a favor aplicado.')
      if (!result.ok) setError(result.error)
      else setOpen(false)
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Aplicar saldo a favor</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Aplicar saldo a favor</DialogTitle>
          <DialogDescription>Saldo disponible: {formatCurrency(unapplied)}. Reparte lo que queda entre las facturas pendientes.</DialogDescription>
        </DialogHeader>
        {invoices.length === 0 ? (
          <p className="text-sm text-muted-foreground">Este cliente no tiene facturas pendientes.</p>
        ) : (
          <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto">
            {invoices.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
                <Checkbox checked={!!checked[row.id]} onCheckedChange={(value) => setChecked((c) => ({ ...c, [row.id]: value === true }))} aria-label={`Aplicar a ${row.fullNumber ?? 'factura'}`} />
                <span className="num flex-1 text-sm">{row.fullNumber ?? 'Sin número'}</span>
                <span className="num text-sm text-muted-foreground">Pendiente {formatCurrency(row.balance)}</span>
                <Input
                  inputMode="decimal"
                  aria-label={`Importe a aplicar a ${row.fullNumber ?? 'la factura'}`}
                  disabled={!checked[row.id]}
                  value={amounts[row.id] ?? ''}
                  onChange={(event) => setAmounts((c) => ({ ...c, [row.id]: event.target.value }))}
                  onBlur={() => setAmounts((c) => ({ ...c, [row.id]: formatMoneyOnBlur(c[row.id] ?? '', { min: 2, max: 2 }) }))}
                  className="w-28 text-right font-mono tabular-nums"
                />
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm text-foreground">
          Aplicado: <span className="num font-medium">{formatCurrency(total)}</span>. Quedará sin aplicar:{' '}
          <span className="num">{formatCurrency(Math.max(0, unapplied - total))}</span>.
        </p>
        {errors.map((message) => (
          <Alert key={message} tone="error">
            {message}
          </Alert>
        ))}
        {error ? <Alert tone="error">{error}</Alert> : null}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancelar</Button>
          </DialogClose>
          <Button onClick={submit} disabled={pending || allocations.length === 0 || errors.length > 0}>
            {pending ? 'Aplicando…' : 'Aplicar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Anulación del cobro: no se borra, queda como anulado con motivo.
function CancelReceipt({ id }: { id: string }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function submit() {
    setError(null)
    startTransition(async () => {
      const result = await runAction(() => cancelPayment({ id, reason }), 'Cobro anulado.')
      if (!result.ok) setError(result.error)
    })
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
          Anular cobro
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Anular este cobro?</AlertDialogTitle>
          <AlertDialogDescription>
            El cobro se conserva como anulado y las facturas recuperan su saldo pendiente. Indica el motivo.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Textarea
          aria-label="Motivo de la anulación"
          rows={3}
          maxLength={300}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Motivo de la anulación"
        />
        {error ? <Alert tone="error">{error}</Alert> : null}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <Button variant="destructive" onClick={submit} disabled={pending || reason.trim() === ''}>
            {pending ? 'Anulando…' : 'Anular cobro'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
