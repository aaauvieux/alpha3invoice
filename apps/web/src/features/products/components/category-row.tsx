'use client'

import { useActionFeedback } from '@/lib/action-feedback'
import { useActionState, useState } from 'react'
import { Pencil, Power, Trash2 } from 'lucide-react'
import { SubmitButton } from '@/components/ui/submit-button'
import { Input } from '@/components/ui/input'
import { deleteCategory, renameCategory, toggleCategoryActive } from '../actions'
import type { CategoryFormState } from '../state'

type CategoryRowProps = {
  id: string
  name: string
  active: boolean
  productCount: number
}

// Una fila de categoría: renombrar en línea, activar/desactivar y eliminar si no tiene productos.
export function CategoryRow({ id, name, active, productCount }: CategoryRowProps) {
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [renameError, setRenameError] = useState<string | null>(null)
  const [deleteState, deleteAction] = useActionState<CategoryFormState, FormData>(deleteCategory, null)
  useActionFeedback(deleteState)

  const hasProducts = productCount > 0

  // Renombrar: cierra el modo edición sólo si se guardó; si no, muestra el error en la fila.
  async function handleRename(formData: FormData) {
    const result = await renameCategory(null, formData)
    if (result?.success) {
      setRenameError(null)
      setEditing(false)
    } else {
      setRenameError(result?.fieldErrors?.name?.[0] ?? result?.error ?? 'No se pudo renombrar la categoría.')
    }
  }

  return (
    <li className="space-y-3 px-4 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {editing ? (
          <form
            action={handleRename}
            className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center"
            noValidate
          >
            <input type="hidden" name="id" value={id} />
            <Input name="name" defaultValue={name} aria-label="Nuevo nombre" className="h-9 max-w-xs" />
            <div className="flex gap-2">
              <SubmitButton pendingLabel="Guardando…">Guardar</SubmitButton>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100"
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <div className="min-w-0 space-y-1">
            <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-zinc-900">
              {name}
              {active ? null : (
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">Inactiva</span>
              )}
            </p>
            <p className="text-sm text-zinc-500">
              {productCount === 1 ? '1 producto' : `${productCount} productos`}
            </p>
          </div>
        )}

        {editing ? null : (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100"
            >
              <Pencil className="size-4" aria-hidden />
              Renombrar
            </button>
            <form action={toggleCategoryActive}>
              <input type="hidden" name="id" value={id} />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100"
              >
                <Power className="size-4" aria-hidden />
                {active ? 'Desactivar' : 'Activar'}
              </button>
            </form>
            {hasProducts ? (
              <span className="px-3 py-2 text-sm text-zinc-400">Tiene productos asociados; desactívala</span>
            ) : confirming ? (
              <form action={deleteAction} className="flex items-center gap-2">
                <input type="hidden" name="id" value={id} />
                <span className="text-sm text-zinc-700">¿Eliminar?</span>
                <button type="submit" className="rounded-lg bg-red-700 px-3 py-2 text-sm font-medium text-white hover:bg-red-800">
                  Sí, eliminar
                </button>
                <button type="button" onClick={() => setConfirming(false)} className="rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100">
                  No
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-red-700 hover:bg-red-50"
              >
                <Trash2 className="size-4" aria-hidden />
                Eliminar
              </button>
            )}
          </div>
        )}
      </div>

      {editing && renameError ? <p className="text-sm text-red-700">{renameError}</p> : null}
      {!editing && deleteState?.error ? <p className="text-sm text-red-700">{deleteState.error}</p> : null}
    </li>
  )
}
