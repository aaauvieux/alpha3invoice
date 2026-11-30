'use client'

import { useActionFeedback } from '@/lib/action-feedback'
import { useActionState } from 'react'
import Link from 'next/link'
import { Alert } from '@/components/ui/alert'
import { Field } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit-button'
import { register } from '../actions'

export function RegisterForm() {
  const [state, formAction] = useActionState(register, null)
  useActionFeedback(state)
  const fe = state?.fieldErrors

  if (state?.success) {
    return (
      <div className="space-y-5">
        <Alert tone="success">{state.message}</Alert>
        <p className="text-center text-sm text-zinc-600">
          <Link href="/login" className="font-medium text-zinc-900 underline-offset-4 hover:underline">
            Volver a iniciar sesión
          </Link>
        </p>
      </div>
    )
  }

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      <Field id="email" label="Email" type="email" autoComplete="email" required errors={fe?.email} />
      <Field
        id="password"
        label="Contraseña"
        type="password"
        autoComplete="new-password"
        required
        errors={fe?.password}
        hint="Mínimo 8 caracteres."
      />
      <Field id="repeatPassword" label="Repite la contraseña" type="password" autoComplete="new-password" required errors={fe?.repeatPassword} />
      <SubmitButton pendingLabel="Creando cuenta…">Crear cuenta</SubmitButton>
      <p className="text-center text-sm text-zinc-600">
        ¿Ya tienes cuenta?{' '}
        <Link href="/login" className="font-medium text-zinc-900 underline-offset-4 hover:underline">
          Inicia sesión
        </Link>
      </p>
    </form>
  )
}
