'use client'

import { useActionState, useState } from 'react'
import { Pencil, Power, Trash2 } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { SubmitButton } from '@/components/ui/submit-button'
import { useActionFeedback } from '@/lib/action-feedback'
import { deleteExpenseCategory, renameExpenseCategory, toggleExpenseCategoryActive, type ExpenseCategoryState } from '../category-actions'

export type ExpenseCategoryRowProps = {
  id: string
  name: string
  active: boolean
  expenseCount: number
  canEdit: boolean
}

const IN_USE_HINT = 'Tiene gastos asociados, desactívala'

// Una categoría de gasto. Renombrar en línea, activar/desactivar, y eliminar solo si no tiene gastos.
export function ExpenseCategoryRow({ id, name, active, expenseCount, canEdit }: ExpenseCategoryRowProps) {
  const [editing, setEditing] = useState(false)
  const [renameError, setRenameError] = useState<string | undefined>(undefined)

  // Solo cierra la edición si el nombre se guardó; si no, muestra el error en la fila.
  const rename = async (previous: ExpenseCategoryState, formData: FormData): Promise<ExpenseCategoryState> => {
    const result = await renameExpenseCategory(previous, formData)
    if (result?.success) {
      setRenameError(undefined)
      setEditing(false)
    } else {
      setRenameError(result?.fieldErrors?.name?.[0] ?? result?.error)
    }
    return result
  }
  const [renameState, renameAction] = useActionState<ExpenseCategoryState, FormData>(rename, null)
  const [toggleState, toggleAction] = useActionState<ExpenseCategoryState, FormData>(toggleExpenseCategoryActive, null)
  const [deleteState, deleteAction] = useActionState<ExpenseCategoryState, FormData>(deleteExpenseCategory, null)
  useActionFeedback(toggleState)
  useActionFeedback(deleteState)

  const inUse = expenseCount > 0
  const usage = expenseCount === 1 ? '1 gasto' : `${expenseCount} gastos`

  return (
    <li className="space-y-3 px-4 py-4">
      {editing ? (
        <form action={renameAction} className="flex flex-col gap-3 sm:flex-row sm:items-start" noValidate>
          <input type="hidden" name="id" value={id} />
          <div className="min-w-0 flex-1 sm:max-w-sm">
            <Field id={`rename-${id}`} name="name" label="Nuevo nombre" defaultValue={name} errors={renameState?.fieldErrors?.name ?? (renameError ? [renameError] : undefined)} />
          </div>
          <div className="flex gap-2 sm:pt-7">
            <SubmitButton pendingLabel="Guardando…">Guardar</SubmitButton>
            <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
              {name}
              {active ? null : <Badge variant="secondary">Inactiva</Badge>}
            </p>
            <p className="text-sm text-muted-foreground">{usage}</p>
          </div>

          {canEdit ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(true)}>
                <Pencil data-icon="inline-start" aria-hidden />
                Renombrar
              </Button>
              <form action={toggleAction}>
                <input type="hidden" name="id" value={id} />
                <Button type="submit" variant="ghost" size="sm">
                  <Power data-icon="inline-start" aria-hidden />
                  {active ? 'Desactivar' : 'Activar'}
                </Button>
              </form>
              <DeleteControl id={id} name={name} disabled={inUse} deleteAction={deleteAction} />
            </div>
          ) : null}
        </div>
      )}

      {!editing && (toggleState?.error || deleteState?.error) ? <Alert tone="error">{toggleState?.error ?? deleteState?.error}</Alert> : null}
    </li>
  )
}

// Eliminar con confirmación. Si hay gastos, el botón está deshabilitado y explica por qué al pasar el cursor.
function DeleteControl({
  id,
  name,
  disabled,
  deleteAction,
}: {
  id: string
  name: string
  disabled: boolean
  deleteAction: (formData: FormData) => void
}) {
  if (disabled) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={0} className="inline-flex" aria-label={IN_USE_HINT}>
            <Button type="button" variant="ghost" size="sm" disabled className="pointer-events-none">
              <Trash2 data-icon="inline-start" aria-hidden />
              Eliminar
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>{IN_USE_HINT}</TooltipContent>
      </Tooltip>
    )
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
          <Trash2 data-icon="inline-start" aria-hidden />
          Eliminar
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form action={deleteAction} className="contents">
          <input type="hidden" name="id" value={id} />
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar la categoría {name}?</AlertDialogTitle>
            <AlertDialogDescription>No tiene gastos asociados. Esta acción no se puede deshacer.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel type="button">Cancelar</AlertDialogCancel>
            <SubmitButton pendingLabel="Eliminando…">Sí, eliminar</SubmitButton>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  )
}
