'use client'

import { useActionState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Field } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit-button'
import type { FormState } from '@/features/auth/state'
import { createTenant } from '../actions'

const ENTITY_OPTIONS = [
  { value: 'empresa', label: 'Empresa', hint: 'Sociedad o empresario con actividad mercantil.' },
  { value: 'profesional', label: 'Profesional', hint: 'Autónomo o profesional que aplica retención de IRPF.' },
] as const

export function OnboardingForm() {
  const [state, formAction] = useActionState<FormState, FormData>(createTenant, null)
  const fe = state?.fieldErrors

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      <Field id="legal_name" label="Razón social" autoComplete="organization" required errors={fe?.legal_name} />
      <Field id="nif" label="NIF / CIF" required errors={fe?.nif} hint="DNI, NIE o CIF." />

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-zinc-800">Tipo</legend>
        <div className="grid gap-2">
          {ENTITY_OPTIONS.map((option, index) => (
            <label
              key={option.value}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-300 bg-white p-3 has-[:checked]:border-zinc-900 has-[:checked]:ring-2 has-[:checked]:ring-zinc-900/10"
            >
              <input
                type="radio"
                name="entity_type"
                value={option.value}
                defaultChecked={index === 0}
                className="mt-1 accent-zinc-900"
              />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium text-zinc-900">{option.label}</span>
                <span className="block text-sm text-zinc-500">{option.hint}</span>
              </span>
            </label>
          ))}
        </div>
        {fe?.entity_type?.[0] ? <p className="text-sm text-red-700">{fe.entity_type[0]}</p> : null}
      </fieldset>

      <SubmitButton pendingLabel="Creando empresa…">Crear empresa</SubmitButton>
    </form>
  )
}
