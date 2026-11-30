'use client'

import { useActionFeedback } from '@/lib/action-feedback'
import { useActionState } from 'react'
import Link from 'next/link'
import { Alert } from '@/components/ui/alert'
import { Field } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit-button'
import { recoverPassword } from '../actions'

export function RecoverForm() {
  const [state, formAction] = useActionState(recoverPassword, null)
  useActionFeedback(state)
  const fe = state?.fieldErrors

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state?.success ? <Alert tone="success">{state.message}</Alert> : null}
      {!state?.success ? (
        <>
          <Field id="email" label="Email" type="email" autoComplete="email" required errors={fe?.email} />
          <SubmitButton pendingLabel="Enviando…">Enviar enlace</SubmitButton>
        </>
      ) : null}
      <p className="text-center text-sm text-zinc-600">
        <Link href="/login" className="font-medium text-zinc-900 underline-offset-4 hover:underline">
          Volver a iniciar sesión
        </Link>
      </p>
    </form>
  )
}
