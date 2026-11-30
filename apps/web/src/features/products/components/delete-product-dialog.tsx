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
import { deleteProduct } from '../actions'
import type { ProductFormState } from '../state'

// Confirmación de borrado de producto. Si la acción tiene éxito redirige.
export function DeleteProductDialog({ id, name }: { id: string; name: string }) {
  const [state, formAction] = useActionState<ProductFormState, FormData>(deleteProduct, null)

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
          <Trash2 data-icon="inline-start" />
          Eliminar
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form action={formAction} className="contents">
          <input type="hidden" name="id" value={id} />
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Las líneas de documentos ya emitidos conservarán el texto del producto. Si prefieres dejar de usarlo, desactívalo.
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
