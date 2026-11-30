'use client'

import { runAction } from '@/lib/action-feedback'
import { useState, useTransition } from 'react'
import { Check, FileOutput, Receipt, X } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { SelectField } from '@/components/ui/field'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import { convertQuote, createCreditNote, invoiceDeliveryNotes, setQuoteStatus } from '../actions'
import { REASON_MAX, RECTIFICATION_OPTIONS, SIMPLIFIED_RECTIFICATION_LABEL, type RectificationCode, validateReason } from '../rectification'

// Rectificar una factura emitida: tipo (R1–R4, o R5 fijo si es F2), motivo y modo.
export function RectifyDialog({ documentId, simplified }: { documentId: string; simplified: boolean }) {
  const [open, setOpen] = useState(false)
  const [type, setType] = useState<RectificationCode>('R4')
  const [reason, setReason] = useState('')
  const [mode, setMode] = useState<'full' | 'partial'>('full')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function submit() {
    const reasonError = validateReason(reason)
    if (reasonError) {
      setError(reasonError)
      return
    }
    setError(null)
    startTransition(async () => {
      const result = await runAction(() => createCreditNote({ sourceId: documentId, type, reason, mode }), 'Rectificativa creada.')
      // Si tiene éxito la acción redirige a la rectificativa; sólo llega aquí en error.
      if (!result.ok) setError(result.error)
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Rectificar</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Rectificar factura</DialogTitle>
          <DialogDescription>Crea una rectificativa en borrador. Los importes salen en negativo.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="rect-type" className="text-sm font-medium text-zinc-800 dark:text-zinc-100">
              Tipo de rectificación
            </label>
            {simplified ? (
              <p className="rounded-lg bg-muted px-3 py-2 text-sm text-foreground">{SIMPLIFIED_RECTIFICATION_LABEL}</p>
            ) : (
              <SelectField
                id="rect-type"
                label="Tipo de rectificación"
                value={type}
                onValueChange={(value) => setType(value as RectificationCode)}
                options={RECTIFICATION_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
              />
            )}
            <p className="text-sm text-muted-foreground">
              {simplified
                ? 'Rectificativa de una factura simplificada.'
                : (RECTIFICATION_OPTIONS.find((option) => option.value === type)?.help ?? '')}
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rect-reason">Motivo</Label>
            <Textarea
              id="rect-reason"
              rows={3}
              maxLength={REASON_MAX}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
            <p className="text-right text-sm text-muted-foreground">
              {reason.length}/{REASON_MAX}
            </p>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium text-foreground">Modo</legend>
            <RadioGroup value={mode} onValueChange={(value) => setMode(value as typeof mode)} className="gap-2">
              <Label htmlFor="rect-mode-full" className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 font-normal has-[[data-state=checked]]:border-brand has-[[data-state=checked]]:bg-accent">
                <RadioGroupItem id="rect-mode-full" value="full" className="mt-1" />
                <span className="text-sm">
                  <span className="block font-medium text-foreground">Anular la factura completa</span>
                  <span className="block text-muted-foreground">Copia todas las líneas con cantidad negativa.</span>
                </span>
              </Label>
              <Label htmlFor="rect-mode-partial" className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 font-normal has-[[data-state=checked]]:border-brand has-[[data-state=checked]]:bg-accent">
                <RadioGroupItem id="rect-mode-partial" value="partial" className="mt-1" />
                <span className="text-sm">
                  <span className="block font-medium text-foreground">Rectificar parcialmente</span>
                  <span className="block text-muted-foreground">Las mismas líneas en negativo para que quites o ajustes las que no cambian.</span>
                </span>
              </Label>
            </RadioGroup>
          </fieldset>

          {error ? <Alert tone="error">{error}</Alert> : null}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancelar</Button>
          </DialogClose>
          <Button onClick={submit} disabled={pending}>
            {pending ? 'Creando…' : 'Crear rectificativa'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Presupuesto: aceptar, rechazar o volver a pendiente.
export function QuoteStatusActions({ id, status }: { id: string; status: string }) {
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function change(next: 'issued' | 'accepted' | 'rejected') {
    setError(null)
    startTransition(async () => {
      const result = await runAction(() => setQuoteStatus({ id, status: next }), 'Estado del presupuesto actualizado.')
      if (!result.ok) setError(result.error)
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {status !== 'accepted' ? (
          <Button variant="outline" size="sm" onClick={() => change('accepted')} disabled={pending}>
            <Check data-icon="inline-start" aria-hidden />
            Marcar aceptado
          </Button>
        ) : null}
        {status !== 'rejected' ? (
          <Button variant="outline" size="sm" onClick={() => change('rejected')} disabled={pending}>
            <X data-icon="inline-start" aria-hidden />
            Marcar rechazado
          </Button>
        ) : null}
        {status !== 'issued' ? (
          <Button variant="ghost" size="sm" onClick={() => change('issued')} disabled={pending}>
            Volver a pendiente
          </Button>
        ) : null}
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  )
}

// Presupuesto: convertir en factura o en albarán (crea un borrador y lo abre).
export function QuoteConvertActions({ id }: { id: string }) {
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function convert(target: 'invoice' | 'delivery_note') {
    setError(null)
    startTransition(async () => {
      const result = await runAction(() => convertQuote({ id, target }), 'Presupuesto convertido.')
      if (!result.ok) setError(result.error)
    })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => convert('invoice')} disabled={pending}>
          <Receipt data-icon="inline-start" aria-hidden />
          Convertir en factura
        </Button>
        <Button variant="outline" size="sm" onClick={() => convert('delivery_note')} disabled={pending}>
          <FileOutput data-icon="inline-start" aria-hidden />
          Convertir en albarán
        </Button>
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  )
}

// Albarán emitido: facturar (una factura con este albarán).
export function FacturarButton({ id }: { id: string }) {
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  return (
    <div className="flex flex-col gap-2">
      <Button
        size="sm"
        onClick={() =>
          startTransition(async () => {
            setError(null)
            const result = await runAction(() => invoiceDeliveryNotes({ ids: [id] }), 'Factura creada a partir de los albaranes.')
            if (!result.ok) setError(result.error)
          })
        }
        disabled={pending}
      >
        <Receipt data-icon="inline-start" aria-hidden />
        Facturar
      </Button>
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  )
}
