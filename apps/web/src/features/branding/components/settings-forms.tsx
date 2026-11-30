'use client'

import { useActionState } from 'react'
import { Alert } from '@/components/ui/alert'
import { SubmitButton } from '@/components/ui/submit-button'
import { saveDefaultVatRate, saveSimplifiedLimit, setCreditNoteUsesInvoice } from '../actions'
import { inputClass } from '@/components/ui/field'
import { SIMPLIFIED_LIMITS, LIMIT_ACTIVITY, LIMIT_GENERAL } from '@/features/documents/simplified'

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
          className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:opacity-60 sm:max-w-xs"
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

// Límite de factura simplificada (F2). Sólo propietario y administrador lo cambian.
export function SimplifiedLimitForm({ current, canEdit }: { current: number; canEdit: boolean }) {
  const [state, formAction] = useActionState(saveSimplifiedLimit, null)
  const labels: Record<number, string> = {
    [LIMIT_GENERAL]: '400 € (general)',
    [LIMIT_ACTIVITY]: '3.000 € (actividades del art. 4.1.b RD 1619/2012)',
  }
  return (
    <form action={formAction} className="space-y-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="simplified_invoice_limit" className="block text-sm font-medium text-zinc-800 dark:text-zinc-100">
          Límite de factura simplificada
        </label>
        <select
          id="simplified_invoice_limit"
          name="simplified_invoice_limit"
          defaultValue={String(current)}
          disabled={!canEdit}
          className={inputClass + ' sm:max-w-md'}
        >
          {SIMPLIFIED_LIMITS.map((limit) => (
            <option key={limit} value={String(limit)}>
              {labels[limit]}
            </option>
          ))}
        </select>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Importe máximo con IVA incluido de una factura simplificada (F2). Por encima, hay que emitir una factura completa.
          El límite de 3.000 € sólo aplica a las actividades del artículo 4.1.b del Real Decreto 1619/2012 (por ejemplo,
          comercio minorista, hostelería y restauración, transporte de personas, peluquería o aparcamiento). Confirma que tu
          actividad está en esa lista antes de cambiarlo.
        </p>
      </div>
      {canEdit ? (
        <>
          <div className="sm:w-56">
            <SubmitButton pendingLabel="Guardando…">Guardar límite</SubmitButton>
          </div>
          {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
          {state?.success ? <Alert tone="success">{state.success}</Alert> : null}
        </>
      ) : null}
    </form>
  )
}
