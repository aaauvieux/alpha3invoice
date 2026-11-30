'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { DateField } from '@/components/ui/date-field'
import { Field, SelectField } from '@/components/ui/field'
import { MoneyField } from '@/components/ui/money-input'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly } from '@/lib/dates'
import { parseDecimal } from '@/lib/parse-decimal'
import { PAYMENT_METHODS } from '../../payments/status'
import { autoAllocate, checkAllocations, sortOldestFirst, type OpenExpense } from '../allocation'
import { loadOpenExpenses, registerSupplierPayment, type OpenExpenseOption } from '../actions'

export type SupplierPaymentFormProps = {
  suppliers: { id: string; label: string }[]
  today: string
  initialSupplierId: string
  initialAmount: string
  initialOpen: OpenExpenseOption[]
  // Gasto que llevó a esta pantalla (botón "Registrar pago" de la ficha de gasto).
  focusExpenseId: string | null
}

const toMoney = (text: string): number => {
  const parsed = parseDecimal(text)
  return parsed.ok ? parsed.value : 0
}

// Número a texto con coma decimal, para los campos de importe.
const numText = (value: number | undefined): string => (value === undefined ? '' : String(value).replace('.', ','))

// Importes iniciales de la edición manual: el reparto automático vigente.
function seedFrom(expenses: readonly OpenExpense[], allocated: Map<string, number>): Record<string, string> {
  return Object.fromEntries(expenses.map((e) => [e.id, numText(allocated.get(e.id))]))
}

// Pago a proveedor: elige proveedor, importe y fecha; el importe se reparte solo entre sus gastos (más antiguo primero).
// Si el usuario ajusta un reparto a mano, el reparto deja de ser automático hasta que lo pida de nuevo.
export function SupplierPaymentForm({ suppliers, today, initialSupplierId, initialAmount, initialOpen, focusExpenseId }: SupplierPaymentFormProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [supplierId, setSupplierId] = useState(initialSupplierId)
  const [open, setOpen] = useState<OpenExpenseOption[]>(initialOpen)
  const [paymentDate, setPaymentDate] = useState(today)
  const [amount, setAmount] = useState(initialAmount)
  const [method, setMethod] = useState<string>('transfer')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [manual, setManual] = useState(false)
  const [manualAmounts, setManualAmounts] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const openExpenses: OpenExpense[] = useMemo(() => open.map((e) => ({ id: e.id, pending: e.pending, dueDate: e.dueDate, issueDate: e.issueDate, invoiceNumber: e.invoiceNumber })), [open])
  const amountValue = toMoney(amount)
  const automatic = useMemo(() => autoAllocate(amountValue, openExpenses), [amountValue, openExpenses])
  const allocations = useMemo(() => {
    if (!manual) return automatic
    return openExpenses
      .map((e) => ({ expenseId: e.id, amount: toMoney(manualAmounts[e.id] ?? '') }))
      .filter((a) => a.amount > 0)
  }, [manual, automatic, openExpenses, manualAmounts])
  const check = checkAllocations(amountValue, allocations, openExpenses)
  const allocatedMap = new Map(allocations.map((a) => [a.expenseId, a.amount]))

  const onSupplierChange = (value: string) => {
    setSupplierId(value)
    setOpen([])
    setManual(false)
    setManualAmounts({})
    setLoadError(null)
    if (!value) return
    startTransition(async () => {
      const result = await loadOpenExpenses(value)
      if (result.ok) setOpen(result.items)
      else setLoadError(result.error)
    })
  }

  const submit = () => {
    setError(null)
    if (!supplierId) return setError('Elige el proveedor.')
    if (!check.ok) return setError(check.error)
    startTransition(async () => {
      const result = await registerSupplierPayment({
        supplier_id: supplierId,
        payment_date: paymentDate,
        amount: amountValue,
        method,
        reference,
        notes,
        allocations: allocations.map((a) => ({ expense_id: a.expenseId, amount: a.amount })),
      })
      if (result.ok) router.push(`/pagos/${result.id}?flash=pago-registrado`)
      else setError(result.error)
    })
  }

  const focus = focusExpenseId ? open.find((e) => e.id === focusExpenseId) : undefined

  return (
    <div className="space-y-6">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {loadError ? <Alert tone="error">{loadError}</Alert> : null}

      <section className="grid gap-5 sm:grid-cols-2" aria-label="Datos del pago">
        <SelectField
          id="supplier"
          label="Proveedor"
          value={supplierId}
          onValueChange={onSupplierChange}
          options={[{ value: '', label: 'Elige un proveedor' }, ...suppliers.map((s) => ({ value: s.id, label: s.label }))]}
          required
        />
        <DateField id="payment_date" name="payment_date" label="Fecha del pago" value={paymentDate} onChange={setPaymentDate} required />
        <MoneyField id="amount" label="Importe del pago" value={amount} onChange={setAmount} required hint={focus ? `Pendiente de esta factura: ${formatCurrency(focus.pending)}` : undefined} />
        <SelectField
          id="method"
          label="Medio de pago"
          value={method}
          onValueChange={setMethod}
          options={PAYMENT_METHODS.map((m) => ({ value: m.value, label: m.label }))}
        />
        <Field id="reference" label="Referencia" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Nº de transferencia, por ejemplo" />
        <Field id="notes" label="Notas" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </section>

      <section aria-label="Reparto del pago" className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">Facturas a las que se aplica</h2>
            <p className="text-sm text-muted-foreground">
              {supplierId ? 'Se reparte primero la más antigua. Puedes cambiar cada importe.' : 'Elige un proveedor para ver sus facturas pendientes.'}
            </p>
          </div>
          {manual ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setManual(false)}>
              Repartir automáticamente
            </Button>
          ) : null}
        </div>

        {supplierId && !pending && openExpenses.length === 0 ? (
          <Alert tone="info">Este proveedor no tiene facturas confirmadas con saldo pendiente. El pago quedará a cuenta.</Alert>
        ) : null}

        {openExpenses.length > 0 ? (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {sortOldestFirst(openExpenses).map((expense) => (
              <li key={expense.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto_11rem] sm:items-center">
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">{expense.invoiceNumber ?? 'Sin número'}</p>
                  <p className="text-sm text-muted-foreground">
                    {expense.issueDate ? formatDateOnly(expense.issueDate, 'short') : '—'}
                    {expense.dueDate ? ` · vence ${formatDateOnly(expense.dueDate, 'short')}` : ''}
                  </p>
                </div>
                <p className="num text-sm text-muted-foreground">Pendiente {formatCurrency(expense.pending)}</p>
                <p className="num text-sm text-muted-foreground sm:text-right">{allocatedMap.get(expense.id) ? `Aplicado ${formatCurrency(allocatedMap.get(expense.id) ?? 0)}` : ''}</p>
                <MoneyField
                  id={`alloc-${expense.id}`}
                  label="Importe a aplicar"
                  value={manual ? (manualAmounts[expense.id] ?? '') : numText(allocatedMap.get(expense.id))}
                  onChange={(value) => {
                    // Al pasar a manual se parte del reparto automático vigente, y después se edita fila a fila.
                    setManualAmounts((current) => ({ ...(manual ? current : seedFrom(openExpenses, allocatedMap)), [expense.id]: value }))
                    setManual(true)
                  }}
                  maxDecimals={2}
                />
              </li>
            ))}
          </ul>
        ) : null}

        {supplierId && amountValue > 0 ? (
          check.ok ? (
            <p className="text-sm text-muted-foreground">
              Aplicado {formatCurrency(check.allocated)}. {check.unallocated > 0 ? `A cuenta: ${formatCurrency(check.unallocated)}.` : 'Sin importe a cuenta.'}
            </p>
          ) : (
            <p className="text-sm text-destructive">{check.error}</p>
          )
        ) : null}
      </section>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-col-reverse gap-3 border-t border-border bg-background/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:flex-row sm:justify-end sm:px-6">
        <Button variant="ghost" asChild>
          <Link href="/pagos">Cancelar</Link>
        </Button>
        <Button type="button" onClick={submit} disabled={pending || !supplierId || amountValue <= 0 || !check.ok}>
          {pending ? 'Registrando…' : 'Registrar pago'}
        </Button>
      </div>
    </div>
  )
}
