'use client'

import { useActionFeedback } from '@/lib/action-feedback'
import { useActionState } from 'react'
import Link from 'next/link'
import { Alert } from '@/components/ui/alert'
import { Field } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit-button'
import { login } from '../actions'

export function LoginForm({ next, initialError }: { next: string; initialError?: string }) {
  const [state, formAction] = useActionState(login, null)
  useActionFeedback(state)
  const fe = state?.fieldErrors

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next} />
      {initialError || state?.error ? <Alert tone="error">{state?.error ?? initialError}</Alert> : null}
      <Field id="email" label="Email" type="email" autoComplete="email" required errors={fe?.email} />
      <Field id="password" label="Contraseña" type="password" autoComplete="current-password" required errors={fe?.password} />
      <div className="flex justify-end text-sm">
        <Link href="/recuperar" className="text-zinc-600 underline-offset-4 hover:text-zinc-900 hover:underline">
          ¿Olvidaste la contraseña?
        </Link>
      </div>
      <SubmitButton pendingLabel="Entrando…">Entrar</SubmitButton>
      <p className="text-center text-sm text-zinc-600">
        ¿No tienes cuenta?{' '}
        <Link href="/registro" className="font-medium text-zinc-900 underline-offset-4 hover:underline">
          Regístrate
        </Link>
      </p>
    </form>
  )
}
