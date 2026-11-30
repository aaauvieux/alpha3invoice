'use client'

import { useActionFeedback } from '@/lib/action-feedback'
import { useActionState, useEffect, useRef } from 'react'
import { Alert } from '@/components/ui/alert'
import { Field } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit-button'
import { createCategory } from '../actions'
import type { CategoryFormState } from '../state'

export function CategoryCreateForm() {
  const [state, formAction] = useActionState<CategoryFormState, FormData>(createCategory, null)
  useActionFeedback(state)
  const formRef = useRef<HTMLFormElement>(null)

  // Tras crear con éxito, limpia el campo para la siguiente categoría.
  useEffect(() => {
    if (state?.success) formRef.current?.reset()
  }, [state])

  const nameError = state?.fieldErrors?.name?.[0]

  return (
    <form ref={formRef} action={formAction} className="space-y-3" noValidate>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <Field
            id="category-name"
            name="name"
            label="Nueva categoría"
            defaultValue={state?.values?.name ?? ''}
            errors={state?.fieldErrors?.name}
            placeholder="Por ejemplo, Servicios de consultoría"
          />
        </div>
        <div className="sm:w-44 sm:pt-7">
          <SubmitButton pendingLabel="Creando…">Crear categoría</SubmitButton>
        </div>
      </div>
      {state?.error && !nameError ? <Alert tone="error">{state.error}</Alert> : null}
      {state?.success ? <Alert tone="success">{state.success}</Alert> : null}
    </form>
  )
}
