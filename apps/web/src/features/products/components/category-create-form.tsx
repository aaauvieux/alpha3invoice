'use client'

import { useActionState, useEffect, useRef } from 'react'
import { Alert } from '@/components/ui/alert'
import { inputClass } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit-button'
import { createCategory } from '../actions'
import type { CategoryFormState } from '../state'

export function CategoryCreateForm() {
  const [state, formAction] = useActionState<CategoryFormState, FormData>(createCategory, null)
  const formRef = useRef<HTMLFormElement>(null)

  // Tras crear con éxito, limpia el campo para la siguiente categoría.
  useEffect(() => {
    if (state?.success) formRef.current?.reset()
  }, [state])

  const nameError = state?.fieldErrors?.name?.[0]

  return (
    <form ref={formRef} action={formAction} className="space-y-3" noValidate>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1 space-y-1.5">
          <label htmlFor="category-name" className="block text-sm font-medium text-zinc-800">
            Nueva categoría
          </label>
          <input
            id="category-name"
            name="name"
            defaultValue={state?.values?.name ?? ''}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? 'category-name-error' : undefined}
            className={inputClass}
            placeholder="Por ejemplo, Servicios de consultoría"
          />
          {nameError ? (
            <p id="category-name-error" className="text-sm text-red-700">
              {nameError}
            </p>
          ) : null}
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
