'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Ban } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { notify } from '@/lib/action-feedback'
import { cancelSupplierPayment } from '../actions'

// Anulación de un pago con motivo. Libera las facturas repartidas; el pago queda como anulado, nunca se borra.
export function CancelPaymentDialog({ paymentId, label }: { paymentId: string; label: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const confirm = () => {
    setError(null)
    startTransition(async () => {
      const result = await cancelSupplierPayment({ payment_id: paymentId, reason })
      if (result.ok) {
        notify({ ok: true }, 'Pago anulado. Las facturas vuelven a estar pendientes.')
        router.refresh()
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="text-destructive hover:text-destructive">
          <Ban data-icon="inline-start" aria-hidden />
          Anular pago
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Anular el pago {label}?</AlertDialogTitle>
          <AlertDialogDescription>
            Las facturas repartidas vuelven a quedar pendientes de pago. El pago no se borra: queda registrado como anulado con su motivo.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-3">
          <Field id="cancel-reason" label="Motivo de la anulación" value={reason} onChange={(e) => setReason(e.target.value)} required />
          {error ? <Alert tone="error">{error}</Alert> : null}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Volver</AlertDialogCancel>
          <AlertDialogAction
            disabled={pending || reason.trim().length < 3}
            onClick={(event) => {
              event.preventDefault()
              confirm()
            }}
          >
            {pending ? 'Anulando…' : 'Sí, anular'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
