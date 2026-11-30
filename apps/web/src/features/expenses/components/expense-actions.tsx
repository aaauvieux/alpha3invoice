'use client'

import { useActionState, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw, RotateCcw, Trash2, UserPlus } from 'lucide-react'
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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit-button'
import { notify, useActionFeedback } from '@/lib/action-feedback'
import { createSupplierFromExpense, deleteExpenseDraft, reopenExpense, type ExpenseFormState } from '../actions'
import { requestExpenseReading } from '../read-client'

// Eliminar un borrador (solo pendientes). Pide confirmación.
export function DeleteExpenseDialog({ id }: { id: string }) {
  const [state, formAction] = useActionState<ExpenseFormState, FormData>(deleteExpenseDraft, null)
  useActionFeedback(state)
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive">
          <Trash2 data-icon="inline-start" aria-hidden />
          Eliminar borrador
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form action={formAction} className="contents">
          <input type="hidden" name="id" value={id} />
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este borrador?</AlertDialogTitle>
            <AlertDialogDescription>Se borrarán los datos y la factura adjunta. Esta acción no se puede deshacer.</AlertDialogDescription>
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

// Reabrir un gasto confirmado para poder editarlo.
export function ReopenExpenseButton({ id }: { id: string }) {
  const [state, formAction] = useActionState<ExpenseFormState, FormData>(reopenExpense, null)
  useActionFeedback(state)
  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="outline">
        <RotateCcw data-icon="inline-start" aria-hidden />
        Reabrir
      </Button>
    </form>
  )
}

// Vuelve a leer la factura con IA. Sustituye los datos actuales, por eso pide confirmación.
export function RereadExpenseButton({ id }: { id: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const run = () =>
    startTransition(async () => {
      const outcome = await requestExpenseReading(id)
      if (outcome.ok) {
        notify({ ok: true }, 'Lectura repetida. Revisa los datos antes de confirmar.')
      } else {
        notify({ ok: false, error: outcome.error })
      }
      router.refresh()
    })

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" disabled={pending}>
          <RefreshCw data-icon="inline-start" aria-hidden className={pending ? 'animate-spin' : undefined} />
          {pending ? 'Leyendo con IA…' : 'Repetir lectura IA'}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Repetir la lectura con IA?</AlertDialogTitle>
          <AlertDialogDescription>
            La cabecera y las líneas de IVA se sustituirán por lo que lea la IA. Los cambios que hayas hecho se perderán.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <Button onClick={run}>Repetir lectura</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// Crea un proveedor español con los datos del gasto y lo vincula. Si el NIF ya existe, enlaza ese proveedor.
export function CreateSupplierDialog({ expenseId, legalName, nif }: { expenseId: string; legalName: string; nif: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  // Al crearse con éxito se cierra el diálogo y se refresca la ficha (el formulario se remonta con los datos nuevos).
  const submit = async (previous: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> => {
    const result = await createSupplierFromExpense(previous, formData)
    if (result?.success) {
      setOpen(false)
      router.refresh()
    }
    return result
  }
  const [state, formAction] = useActionState<ExpenseFormState, FormData>(submit, null)
  useActionFeedback(state)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" type="button">
          <UserPlus data-icon="inline-start" aria-hidden />
          Crear proveedor con estos datos
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form action={formAction} className="space-y-5">
          <input type="hidden" name="id" value={expenseId} />
          <DialogHeader>
            <DialogTitle>Crear proveedor</DialogTitle>
            <DialogDescription>Se crea un proveedor español y se vincula a este gasto. Los datos completos se pueden editar después en su ficha.</DialogDescription>
          </DialogHeader>
          {state?.error && !state.fieldErrors ? <Alert tone="error">{state.error}</Alert> : null}
          <Field id="new-supplier-name" name="legal_name" label="Razón social" required defaultValue={legalName} errors={state?.fieldErrors?.legal_name} />
          <Field id="new-supplier-nif" name="nif" label="NIF / CIF" required defaultValue={nif} errors={state?.fieldErrors?.nif} autoComplete="off" />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <SubmitButton pendingLabel="Creando…">Crear y vincular</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
