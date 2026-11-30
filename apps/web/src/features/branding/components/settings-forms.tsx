'use client'

import { useActionFeedback } from '@/lib/action-feedback'
import { useActionState, useState } from 'react'
import { Alert } from '@/components/ui/alert'
import { useGuardOnSuccess } from '@/components/ui/form-guard'
import { CheckboxField, Field, SelectField, SwitchField } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit-button'
import { saveDefaultPaymentTerms, saveDefaultVatRate, saveDeliveryValued, saveSimplifiedLimit, setCreditNoteUsesInvoice } from '../actions'
import { TERMS_CUSTOM } from '@/features/customers/schema'
import { MAX_PAYMENT_TERMS, PAYMENT_TERMS_OPTIONS } from '@/features/payments/due-date'
import { SIMPLIFIED_LIMITS, LIMIT_ACTIVITY, LIMIT_GENERAL } from '@/features/documents/simplified'

export type VatOption = { label: string; rate: number }

// Pie común de los formularios de Documentos: guardar (sólo con permiso), avisos y toast del resultado.
function SettingsFooter({ canEdit, label, state }: { canEdit: boolean; label: string; state: { error?: string; success?: string } | null }) {
  if (!canEdit) return null
  return (
    <>
      <div className="sm:w-56">
        <SubmitButton pendingLabel="Guardando…">{label}</SubmitButton>
      </div>
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state?.success ? <Alert tone="success">{state.success}</Alert> : null}
    </>
  )
}

export function DefaultVatForm({ rates, current, canEdit }: { rates: VatOption[]; current: number; canEdit: boolean }) {
  const [state, formAction] = useActionState(saveDefaultVatRate, null)
  useActionFeedback(state)
  useGuardOnSuccess(state)
  return (
    <form action={formAction} className="space-y-4">
      <SelectField
        id="default_vat_rate"
        name="default_vat_rate"
        label="IVA por defecto"
        defaultValue={String(current)}
        disabled={!canEdit}
        options={rates.map((option) => ({ value: String(option.rate), label: option.label }))}
        hint="Se aplica a las líneas nuevas de factura y a los productos nuevos."
        className="sm:max-w-xs"
      />
      <SettingsFooter canEdit={canEdit} label="Guardar IVA por defecto" state={state} />
    </form>
  )
}

export function CreditNoteToggleForm({ usesInvoice, canEdit }: { usesInvoice: boolean; canEdit: boolean }) {
  const [state, formAction] = useActionState(setCreditNoteUsesInvoice, null)
  useActionFeedback(state)
  useGuardOnSuccess(state)
  return (
    <form action={formAction} className="space-y-3">
      <CheckboxField
        id="use_invoice"
        name="use_invoice"
        label="Usar la plantilla de factura"
        defaultChecked={usesInvoice}
        disabled={!canEdit}
      />
      <SettingsFooter canEdit={canEdit} label="Guardar" state={state} />
    </form>
  )
}

// Límite de factura simplificada (F2). Sólo propietario y administrador lo cambian.
export function SimplifiedLimitForm({ current, canEdit }: { current: number; canEdit: boolean }) {
  const [state, formAction] = useActionState(saveSimplifiedLimit, null)
  useActionFeedback(state)
  useGuardOnSuccess(state)
  const labels: Record<number, string> = {
    [LIMIT_GENERAL]: '400 € (general)',
    [LIMIT_ACTIVITY]: '3.000 € (actividades del art. 4.1.b RD 1619/2012)',
  }
  return (
    <form action={formAction} className="space-y-4">
      <SelectField
        id="simplified_invoice_limit"
        name="simplified_invoice_limit"
        label="Límite de factura simplificada"
        defaultValue={String(current)}
        disabled={!canEdit}
        options={SIMPLIFIED_LIMITS.map((limit) => ({ value: String(limit), label: labels[limit] }))}
        hint="Importe máximo con IVA incluido de una factura simplificada (F2). Por encima, hay que emitir una factura completa. El límite de 3.000 € sólo aplica a las actividades del artículo 4.1.b del Real Decreto 1619/2012 (por ejemplo, comercio minorista, hostelería y restauración, transporte de personas, peluquería o aparcamiento). Confirma que tu actividad está en esa lista antes de cambiarlo."
        className="sm:max-w-md"
      />
      <SettingsFooter canEdit={canEdit} label="Guardar límite" state={state} />
    </form>
  )
}

// Albarán: valorado o sin valorar en el PDF. Sólo propietario y administrador lo cambian.
export function DeliveryValuedForm({ current, canEdit }: { current: boolean; canEdit: boolean }) {
  const [state, formAction] = useActionState(saveDeliveryValued, null)
  useActionFeedback(state)
  useGuardOnSuccess(state)
  return (
    <form action={formAction} className="space-y-4">
      <SwitchField
        id="delivery_note_valued"
        name="delivery_note_valued"
        label="Mostrar precios e importes en el albarán"
        description="Si lo desactivas, el PDF sólo muestra cantidades y descripciones. Los albaranes sin valorar no llevan precios, IVA ni totales."
        defaultChecked={current}
        disabled={!canEdit}
      />
      <SettingsFooter canEdit={canEdit} label="Guardar" state={state} />
    </form>
  )
}

// Condiciones de pago por defecto: se usan en el vencimiento de las facturas de clientes sin condiciones propias.
export function DefaultPaymentTermsForm({ current, canEdit }: { current: number; canEdit: boolean }) {
  const [state, formAction] = useActionState(saveDefaultPaymentTerms, null)
  useActionFeedback(state)
  useGuardOnSuccess(state)
  const fixed = (PAYMENT_TERMS_OPTIONS as readonly number[]).includes(current)
  const [choice, setChoice] = useState(fixed ? String(current) : TERMS_CUSTOM)
  return (
    <form action={formAction} className="space-y-4">
      <SelectField
        id="default_payment_terms"
        name="default_payment_terms"
        label="Condiciones de pago por defecto"
        value={choice}
        onValueChange={setChoice}
        disabled={!canEdit}
        options={[
          ...PAYMENT_TERMS_OPTIONS.map((days) => ({ value: String(days), label: days === 0 ? 'Contado' : `${days} días` })),
          { value: TERMS_CUSTOM, label: 'Personalizado' },
        ]}
        hint="Vencimiento de las facturas de clientes que no tienen condiciones propias. Se calcula desde la fecha de emisión."
        className="sm:max-w-md"
      />
      {choice === TERMS_CUSTOM ? (
        <Field
          id="default_payment_terms_custom"
          label="Días hasta el vencimiento"
          inputMode="numeric"
          defaultValue={fixed ? '' : String(current)}
          disabled={!canEdit}
          hint={`Entre 0 y ${MAX_PAYMENT_TERMS} días.`}
          className="sm:max-w-md"
        />
      ) : null}
      <SettingsFooter canEdit={canEdit} label="Guardar condiciones" state={state} />
    </form>
  )
}
