'use client'

import Link from 'next/link'
import { useActionState, useState, type ReactNode } from 'react'
import { Alert } from '@/components/ui/alert'
import { Field, inputClass } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit-button'
import { createCustomer, updateCustomer, type CustomerFormState } from '../actions'
import { MAX_PAYMENT_TERMS } from '../../payments/due-date'
import { SPAIN, TERMS_CUSTOM } from '../schema'

type CustomerFormProps = {
  mode: 'create' | 'edit'
  id?: string
  defaults: Record<string, string>
}

export function CustomerForm({ mode, id, defaults }: CustomerFormProps) {
  const action = mode === 'create' ? createCustomer : updateCustomer
  const [state, formAction] = useActionState<CustomerFormState, FormData>(action, null)

  // Tras un error, repoblamos los campos con lo que escribió el usuario.
  const value = (name: string) => state?.values?.[name] ?? defaults[name] ?? ''
  const errors = (name: string) => state?.fieldErrors?.[name]

  const [countryCode, setCountryCode] = useState(value('country_code') || 'ES')
  const [nif, setNif] = useState(value('nif'))
  const [termsChoice, setTermsChoice] = useState(value('payment_terms'))

  const isForeign = countryCode === 'XX'

  return (
    <form action={formAction} className="space-y-8" noValidate>
      {id ? <input type="hidden" name="id" value={id} /> : null}

      {state?.error && !state.fieldErrors?.nif ? <Alert tone="error">{state.error}</Alert> : null}

      <Section title="Identificación">
        <Field
          id="legal_name"
          label="Nombre o razón social"
          required
          autoComplete="organization"
          defaultValue={value('legal_name')}
          errors={errors('legal_name')}
          className="sm:col-span-2"
        />

        <div className="space-y-1.5">
          <label htmlFor="nif" className="block text-sm font-medium text-zinc-800">
            NIF / CIF
          </label>
          <input
            id="nif"
            name="nif"
            value={nif}
            onChange={(event) => setNif(event.target.value)}
            aria-invalid={Boolean(errors('nif'))}
            aria-describedby={errors('nif') ? 'nif-error' : 'nif-hint'}
            className={inputClass}
            autoComplete="off"
          />
          {errors('nif') ? (
            <p id="nif-error" className="text-sm text-red-700">
              {errors('nif')?.[0]}
            </p>
          ) : nif.trim() === '' ? (
            <p id="nif-hint" className="text-sm text-amber-700">
              Sin NIF no podrás emitir facturas completas a este cliente.
            </p>
          ) : (
            <p id="nif-hint" className="text-sm text-zinc-500">
              DNI, NIE o CIF. Se guarda en mayúsculas.
            </p>
          )}
        </div>
      </Section>

      <Section title="Dirección">
        <div className="space-y-1.5">
          <label htmlFor="country_code" className="block text-sm font-medium text-zinc-800">
            País
          </label>
          <select
            id="country_code"
            name="country_code"
            value={countryCode}
            onChange={(event) => setCountryCode(event.target.value)}
            className={inputClass}
          >
            <option value="ES">{SPAIN}</option>
            <option value="XX">Otro país</option>
          </select>
        </div>

        {isForeign ? (
          <Field
            id="country"
            label="Nombre del país"
            required
            defaultValue={value('country')}
            errors={errors('country')}
          />
        ) : null}

        <Field
          id="address_line"
          label="Dirección"
          autoComplete="street-address"
          defaultValue={value('address_line')}
          errors={errors('address_line')}
          className="sm:col-span-2"
        />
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
      </Section>

      <Section title="Contacto y cobro">
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          defaultValue={value('email')}
          errors={errors('email')}
        />
        <Field
          id="phone"
          label="Teléfono"
          type="tel"
          autoComplete="tel"
          defaultValue={value('phone')}
          errors={errors('phone')}
        />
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
        <div className="space-y-1.5">
          <label htmlFor="payment_terms" className="block text-sm font-medium text-zinc-800">
            Condiciones de pago
          </label>
          <select
            id="payment_terms"
            name="payment_terms"
            value={termsChoice}
            onChange={(event) => setTermsChoice(event.target.value)}
            aria-invalid={Boolean(errors('payment_terms'))}
            className={inputClass}
          >
            <option value="">Usar las de la empresa</option>
            <option value="0">Contado</option>
            <option value="15">15 días</option>
            <option value="30">30 días</option>
            <option value="45">45 días</option>
            <option value="60">60 días</option>
            <option value="90">90 días</option>
            <option value={TERMS_CUSTOM}>Personalizado</option>
          </select>
          {errors('payment_terms') ? (
            <p className="text-sm text-red-700">{errors('payment_terms')?.[0]}</p>
          ) : (
            <p className="text-sm text-zinc-500">Determina el vencimiento de sus facturas.</p>
          )}
        </div>
        {termsChoice === TERMS_CUSTOM ? (
          <Field
            id="payment_terms_custom"
            label="Días hasta el vencimiento"
            inputMode="numeric"
            defaultValue={value('payment_terms_custom')}
            errors={errors('payment_terms_custom')}
            hint={`Entre 0 y ${MAX_PAYMENT_TERMS} días.`}
          />
        ) : null}
      </Section>

      <Section title="Notas">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="notes" className="block text-sm font-medium text-zinc-800">
            Notas internas
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={4}
            maxLength={2000}
            defaultValue={value('notes')}
            aria-invalid={Boolean(errors('notes'))}
            className={inputClass}
          />
          {errors('notes') ? <p className="text-sm text-red-700">{errors('notes')?.[0]}</p> : null}
        </div>
      </Section>

      <div className="flex flex-col-reverse gap-3 border-t border-zinc-200 pt-6 sm:flex-row sm:justify-end">
        <Link
          href={mode === 'edit' && id ? `/clientes/${id}` : '/clientes'}
          className="inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
        >
          Cancelar
        </Link>
        <div className="sm:w-48">
          <SubmitButton pendingLabel="Guardando…">{mode === 'create' ? 'Crear cliente' : 'Guardar cambios'}</SubmitButton>
        </div>
      </div>
    </form>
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
