'use client'

import { useActionState, useRef } from 'react'
import { Trash2 } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { SubmitButton } from '@/components/ui/submit-button'
import { deleteCustomer, type CustomerFormState } from '../actions'

export function DeleteCustomerDialog({ id, name }: { id: string; name: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [state, formAction] = useActionState<CustomerFormState, FormData>(deleteCustomer, null)

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
      >
        <Trash2 className="size-4" aria-hidden />
        Eliminar
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="delete-title"
        className="w-[calc(100%-2rem)] max-w-md rounded-xl border border-zinc-200 bg-white p-0 shadow-xl backdrop:bg-zinc-900/30"
      >
        <form action={formAction} className="space-y-5 p-6">
          <input type="hidden" name="id" value={id} />
          <div className="space-y-2">
            <h2 id="delete-title" className="text-lg font-semibold text-zinc-900">
              ¿Eliminar a {name}?
            </h2>
            <p className="text-sm text-zinc-600">
              Esta acción no se puede deshacer. Si el cliente tiene documentos o cobros, no se podrá eliminar: en ese caso
              desactívalo.
            </p>
          </div>

          {state?.error ? <Alert tone="error">{state.error}</Alert> : null}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
            >
              Cancelar
            </button>
            <div className="sm:w-44">
              <SubmitButton pendingLabel="Eliminando…">Sí, eliminar</SubmitButton>
            </div>
          </div>
        </form>
      </dialog>
    </>
  )
}
