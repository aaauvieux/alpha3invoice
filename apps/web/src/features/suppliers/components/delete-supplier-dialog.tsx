'use client'

import { useActionState } from 'react'
import { Trash2 } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { SubmitButton } from '@/components/ui/submit-button'
import { useActionFeedback } from '@/lib/action-feedback'
import { deleteSupplier, type SupplierFormState } from '../actions'

// Confirmación de borrado. Con "trigger" en false, el diálogo lo abre un control externo (menú móvil).
export function DeleteSupplierDialog({
  id,
  name,
  open,
  onOpenChange,
  trigger = true,
}: {
  id: string
  name: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
  trigger?: boolean
}) {
  const [state, formAction] = useActionState<SupplierFormState, FormData>(deleteSupplier, null)
  useActionFeedback(state)

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {trigger ? (
        <AlertDialogTrigger asChild>
          <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
            <Trash2 data-icon="inline-start" />
            Eliminar
          </Button>
        </AlertDialogTrigger>
      ) : null}
      <AlertDialogContent>
        <form action={formAction} className="contents">
          <input type="hidden" name="id" value={id} />
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar a {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Si el proveedor tiene gastos asociados, no se podrá eliminar: en ese caso
              desactívalo.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {state?.error ? <Alert tone="error">{state.error}</Alert> : null}

          <AlertDialogFooter>
            <AlertDialogCancel type="button">Cancelar</AlertDialogCancel>
            <SubmitButton pendingLabel="Eliminando…">Sí, eliminar</SubmitButton>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  )
}
