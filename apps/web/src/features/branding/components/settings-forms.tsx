'use client'

import { useActionState } from 'react'
import { Alert } from '@/components/ui/alert'
import { SubmitButton } from '@/components/ui/submit-button'
import { saveDefaultVatRate, setCreditNoteUsesInvoice } from '../actions'

export type VatOption = { label: string; rate: number }

export function DefaultVatForm({ rates, current, canEdit }: { rates: VatOption[]; current: number; canEdit: boolean }) {
  const [state, formAction] = useActionState(saveDefaultVatRate, null)
  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="default_vat_rate" className="block text-sm font-medium text-zinc-800">
          IVA por defecto
        </label>
        <select
          id="default_vat_rate"
          name="default_vat_rate"
          defaultValue={String(current)}
          disabled={!canEdit}
          className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 disabled:opacity-60 sm:max-w-xs"
        >
          {rates.map((option) => (
            <option key={option.rate} value={String(option.rate)}>
              {option.label}
            </option>
          ))}
        </select>
        <p className="text-sm text-zinc-500">Se aplica a las líneas nuevas de factura y a los productos nuevos.</p>
      </div>
      {canEdit ? (
        <>
          <div className="sm:w-56">
            <SubmitButton pendingLabel="Guardando…">Guardar IVA por defecto</SubmitButton>
          </div>
          {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
          {state?.success ? <Alert tone="success">{state.success}</Alert> : null}
        </>
      ) : null}
    </form>
  )
}

export function CreditNoteToggleForm({ usesInvoice, canEdit }: { usesInvoice: boolean; canEdit: boolean }) {
  const [state, formAction] = useActionState(setCreditNoteUsesInvoice, null)
  return (
    <form action={formAction} className="space-y-3">
      <label className="flex items-center gap-3 text-sm text-zinc-800">
        <input
          type="checkbox"
          name="use_invoice"
          defaultChecked={usesInvoice}
          disabled={!canEdit}
          className="size-4 rounded border-zinc-300"
        />
        Usar la plantilla de factura
      </label>
      {canEdit ? (
        <>
          <div className="sm:w-56">
            <SubmitButton pendingLabel="Guardando…">Guardar</SubmitButton>
          </div>
          {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
          {state?.success ? <Alert tone="success">{state.success}</Alert> : null}
        </>
      ) : null}
    </form>
  )
}
