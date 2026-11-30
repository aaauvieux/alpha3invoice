'use client'

import { useActionFeedback } from '@/lib/action-feedback'
import { useActionState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Field } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit-button'
import { updatePassword } from '../actions'

export function NewPasswordForm() {
  const [state, formAction] = useActionState(updatePassword, null)
  useActionFeedback(state)
  const fe = state?.fieldErrors

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      <Field id="password" label="Nueva contraseña" type="password" autoComplete="new-password" required errors={fe?.password} hint="Mínimo 8 caracteres." />
      <Field id="repeatPassword" label="Repite la nueva contraseña" type="password" autoComplete="new-password" required errors={fe?.repeatPassword} />
      <SubmitButton pendingLabel="Guardando…">Guardar contraseña</SubmitButton>
    </form>
  )
}
