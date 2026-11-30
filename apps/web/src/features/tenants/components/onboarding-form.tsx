'use client'

import { useActionFeedback } from '@/lib/action-feedback'
import { useActionState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Field } from '@/components/ui/field'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { SubmitButton } from '@/components/ui/submit-button'
import type { FormState } from '@/features/auth/state'
import { createTenant } from '../actions'

const ENTITY_OPTIONS = [
  { value: 'empresa', label: 'Empresa', hint: 'Sociedad o empresario con actividad mercantil.' },
  { value: 'profesional', label: 'Profesional', hint: 'Autónomo o profesional que aplica retención de IRPF.' },
] as const

export function OnboardingForm() {
  const [state, formAction] = useActionState<FormState, FormData>(createTenant, null)
  useActionFeedback(state)
  const fe = state?.fieldErrors

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      <Field id="legal_name" label="Razón social" autoComplete="organization" required errors={fe?.legal_name} />
      <Field id="nif" label="NIF / CIF" required errors={fe?.nif} hint="DNI, NIE o CIF." />

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground">Tipo</legend>
        <RadioGroup name="entity_type" defaultValue="empresa" className="grid gap-2" aria-invalid={Boolean(fe?.entity_type?.[0])}>
          {ENTITY_OPTIONS.map((option) => (
            <Label
              key={option.value}
              htmlFor={`entity-${option.value}`}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-input bg-background p-3 font-normal has-[[data-state=checked]]:border-brand has-[[data-state=checked]]:ring-2 has-[[data-state=checked]]:ring-brand/20"
            >
              <RadioGroupItem id={`entity-${option.value}`} value={option.value} className="mt-1" />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium text-foreground">{option.label}</span>
                <span className="block text-sm text-muted-foreground">{option.hint}</span>
              </span>
            </Label>
          ))}
        </RadioGroup>
        {fe?.entity_type?.[0] ? <p className="text-sm text-destructive">{fe.entity_type[0]}</p> : null}
      </fieldset>

      <SubmitButton pendingLabel="Creando empresa…">Crear empresa</SubmitButton>
    </form>
  )
}
