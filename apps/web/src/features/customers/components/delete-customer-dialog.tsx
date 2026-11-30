'use client'

import { useActionFeedback } from '@/lib/action-feedback'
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
import { deleteCustomer, type CustomerFormState } from '../actions'

// Confirmación de borrado. Si la acción tiene éxito redirige; el diálogo no necesita cerrarse a mano.
export function DeleteCustomerDialog({ id, name, open, onOpenChange, trigger = true }: { id: string; name: string; open?: boolean; onOpenChange?: (open: boolean) => void; trigger?: boolean }) {
  const [state, formAction] = useActionState<CustomerFormState, FormData>(deleteCustomer, null)
  useActionFeedback(state)

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {trigger ? <AlertDialogTrigger asChild>
        <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
          <Trash2 data-icon="inline-start" />
          Eliminar
        </Button>
      </AlertDialogTrigger> : null}
      <AlertDialogContent>
        <form action={formAction} className="contents">
          <input type="hidden" name="id" value={id} />
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar a {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Si el cliente tiene documentos o cobros, no se podrá eliminar: en ese caso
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
