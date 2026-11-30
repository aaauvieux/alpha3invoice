'use client'

import { useActionState, useEffect, useRef } from 'react'
import { Alert } from '@/components/ui/alert'
import { Field } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit-button'
import { useActionFeedback } from '@/lib/action-feedback'
import { createExpenseCategory, type ExpenseCategoryState } from '../category-actions'

// Alta de una categoría de gasto. Tras crearla, limpia el campo para la siguiente.
export function ExpenseCategoryCreateForm() {
  const [state, formAction] = useActionState<ExpenseCategoryState, FormData>(createExpenseCategory, null)
  useActionFeedback(state)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state?.success) formRef.current?.reset()
  }, [state])

  const nameError = state?.fieldErrors?.name
  return (
    <form ref={formRef} action={formAction} className="space-y-3" noValidate>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <Field id="expense-category-name" name="name" label="Nueva categoría" errors={nameError} placeholder="Por ejemplo, Combustible" autoComplete="off" />
        </div>
        <div className="sm:w-44 sm:pt-7">
          <SubmitButton pendingLabel="Creando…">Crear categoría</SubmitButton>
        </div>
      </div>
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
    </form>
  )
}
