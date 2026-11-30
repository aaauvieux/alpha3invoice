'use client'

import { useActionState, useRef, useState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Field, SelectField, TextareaField } from '@/components/ui/field'
import { FormActionBar, FormErrorSummary, FormSection, useFocusFirstInvalid, useUnsavedChanges } from '@/components/ui/form-layout'
import { useActionFeedback } from '@/lib/action-feedback'
import { SPAIN, TERMS_CUSTOM } from '../../customers/schema'
import { MAX_PAYMENT_TERMS } from '../../payments/due-date'
import { createSupplier, updateSupplier, type SupplierFormState } from '../actions'

type SupplierFormProps = {
  mode: 'create' | 'edit'
  id?: string
  defaults: Record<string, string>
}

// Nombres legibles para el resumen de errores.
const LABELS: Record<string, string> = {
  legal_name: 'Razón social',
  nif: 'NIF / CIF',
  country_code: 'País',
  country: 'Nombre del país',
  postal_code: 'Código postal',
  email: 'Email',
  phone: 'Teléfono',
  iban: 'IBAN',
  payment_terms: 'Condiciones de pago',
  payment_terms_custom: 'Días hasta el vencimiento',
  notes: 'Notas',
}

export function SupplierForm({ mode, id, defaults }: SupplierFormProps) {
  const action = mode === 'create' ? createSupplier : updateSupplier
  const [state, formAction] = useActionState<SupplierFormState, FormData>(action, null)
  const formRef = useRef<HTMLFormElement>(null)
  useUnsavedChanges(formRef)
  useFocusFirstInvalid(formRef, state?.fieldErrors)
  useActionFeedback(state)

  // Tras un error, repoblamos los campos con lo que escribió el usuario.
  const value = (name: string) => state?.values?.[name] ?? defaults[name] ?? ''
  const errors = (name: string) => state?.fieldErrors?.[name]

  const [countryCode, setCountryCode] = useState(value('country_code') || 'ES')
  const [termsChoice, setTermsChoice] = useState(value('payment_terms'))
  const isForeign = countryCode === 'XX'

  return (
    <form ref={formRef} action={formAction} className="space-y-6" noValidate>
      {id ? <input type="hidden" name="id" value={id} /> : null}

      <FormErrorSummary errors={state?.fieldErrors} labels={LABELS} />
      {state?.error && !state.fieldErrors?.nif ? <Alert tone="error">{state.error}</Alert> : null}

      <FormSection title="Datos fiscales" description="Aparecen en los gastos y pagos asociados a este proveedor.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="legal_name" label="Razón social" required autoComplete="organization" defaultValue={value('legal_name')} errors={errors('legal_name')} className="sm:col-span-2" />
          <Field
            id="nif"
            label="NIF / CIF"
            defaultValue={value('nif')}
            errors={errors('nif')}
            autoComplete="off"
            hint={isForeign ? 'Puedes indicar el IVA intracomunitario, p. ej. FR12345678901.' : 'DNI, NIE o CIF. Se guarda en mayúsculas. Opcional.'}
          />
        </div>
      </FormSection>

      <FormSection title="Dirección">
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            id="country_code"
            label="País"
            name="country_code"
            value={countryCode}
            onValueChange={setCountryCode}
            errors={errors('country_code')}
            options={[
              { value: 'ES', label: SPAIN },
              { value: 'XX', label: 'Otro país' },
            ]}
          />
          {isForeign ? <Field id="country" label="Nombre del país" required defaultValue={value('country')} errors={errors('country')} /> : null}
          <Field id="address_line" label="Dirección" autoComplete="street-address" defaultValue={value('address_line')} errors={errors('address_line')} className="sm:col-span-2" />
          <Field id="city" label="Ciudad" autoComplete="address-level2" defaultValue={value('city')} errors={errors('city')} />
          <Field
            id="postal_code"
            label="Código postal"
            inputMode="numeric"
            autoComplete="postal-code"
            defaultValue={value('postal_code')}
            errors={errors('postal_code')}
            hint={isForeign ? undefined : '5 dígitos.'}
          />
          <Field id="province" label="Provincia" defaultValue={value('province')} errors={errors('province')} />
        </div>
      </FormSection>

      <FormSection title="Contacto">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="email" label="Email" type="email" autoComplete="email" defaultValue={value('email')} errors={errors('email')} />
          <Field id="phone" label="Teléfono" type="tel" autoComplete="tel" defaultValue={value('phone')} errors={errors('phone')} />
        </div>
      </FormSection>

      <FormSection title="Pago" description="Cómo le pagas y en qué plazo.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            id="iban"
            label="IBAN"
            autoComplete="off"
            spellCheck={false}
            defaultValue={value('iban')}
            errors={errors('iban')}
            className="sm:col-span-2"
            hint="Opcional. Se guarda sin espacios."
          />
          <SelectField
            id="payment_terms"
            label="Condiciones de pago"
            name="payment_terms"
            value={termsChoice}
            onValueChange={setTermsChoice}
            errors={errors('payment_terms')}
            hint="Plazo para pagar sus facturas. Contado = pago inmediato."
            options={[
              { value: '', label: 'Contado' },
              { value: '15', label: '15 días' },
              { value: '30', label: '30 días' },
              { value: '45', label: '45 días' },
              { value: '60', label: '60 días' },
              { value: '90', label: '90 días' },
              { value: TERMS_CUSTOM, label: 'Personalizado' },
            ]}
          />
          {termsChoice === TERMS_CUSTOM ? (
            <Field
              id="payment_terms_custom"
              label="Días hasta el pago"
              inputMode="numeric"
              defaultValue={value('payment_terms_custom')}
              errors={errors('payment_terms_custom')}
              hint={`Entre 0 y ${MAX_PAYMENT_TERMS} días.`}
            />
          ) : null}
        </div>
      </FormSection>

      <FormSection title="Notas">
        <TextareaField id="notes" label="Notas internas" rows={4} maxLength={2000} defaultValue={value('notes')} errors={errors('notes')} hint="Solo las ves tú." />
      </FormSection>

      <FormActionBar cancelHref={mode === 'edit' && id ? `/proveedores/${id}` : '/proveedores'} submitLabel={mode === 'create' ? 'Crear proveedor' : 'Guardar cambios'} />
    </form>
  )
}
