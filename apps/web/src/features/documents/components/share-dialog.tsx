'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Link2, Mail, MessageCircle } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatTimestamp } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { createInvoiceShareLink } from '../share/actions'
import { DEFAULT_SHARE_DAYS, SHARE_DAY_OPTIONS, type ShareDays } from '../share/days'
import { buildMailtoUrl, buildShareMessage, buildWhatsAppUrl, invoiceSubject } from '../share/message'
import { inputClass } from '@/components/ui/field'

export type ShareDialogProps = {
  documentId: string
  fullNumber: string | null
  total: number
  customerName: string | null
  customerEmail: string | null
  companyName: string
}

type ShareState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; url: string; expiresAt: Date | null }
  | { status: 'error'; message: string }

const COPY_FEEDBACK_MS = 2000

export function ShareDialog(props: ShareDialogProps) {
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [days, setDays] = useState<ShareDays>(DEFAULT_SHARE_DAYS)
  const [share, setShare] = useState<ShareState>({ status: 'idle' })
  const [copied, setCopied] = useState(false)

  // Limpia el temporizador de "Copiado" al desmontar.
  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current)
    }
  }, [])

  async function generate() {
    setShare({ status: 'loading' })
    setCopied(false)
    const result = await createInvoiceShareLink({ documentId: props.documentId, days })
    if (!result.ok) {
      setShare({ status: 'error', message: result.error })
      return
    }
    setShare({
      status: 'ready',
      url: result.url,
      expiresAt: result.expiresAt ? new Date(result.expiresAt) : null,
    })
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      if (copyTimer.current) clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), COPY_FEEDBACK_MS)
    } catch {
      setShare({ status: 'error', message: 'No se pudo copiar. Selecciona el enlace y cópialo a mano.' })
    }
  }

  const ready = share.status === 'ready' ? share : null
  const message = ready
    ? buildShareMessage({
        customerName: props.customerName,
        fullNumber: props.fullNumber ?? 'sin número',
        total: props.total,
        url: ready.url,
        expiresAt: ready.expiresAt,
        companyName: props.companyName,
      })
    : null

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Link2 data-icon="inline-start" />
          Compartir
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Compartir factura</DialogTitle>
          <DialogDescription>
            Genera un enlace temporal de descarga. Cualquiera que lo tenga podrá abrir el PDF hasta que caduque.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="share-days">Validez</Label>
            <select
              id="share-days"
              value={days}
              onChange={(event) => setDays(Number(event.target.value) as ShareDays)}
              className={inputClass}
            >
              {SHARE_DAY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option} días
                </option>
              ))}
            </select>
          </div>
          <Button onClick={() => void generate()} disabled={share.status === 'loading'}>
            {share.status === 'loading' ? 'Generando…' : 'Generar enlace'}
          </Button>
        </div>

        {share.status === 'error' ? <Alert tone="error">{share.message}</Alert> : null}

        {ready ? (
          <div className="flex flex-col gap-4">
            <div className="flex gap-2">
              <Input
                readOnly
                value={ready.url}
                aria-label="Enlace de la factura"
                onFocus={(event) => event.currentTarget.select()}
                className="min-w-0 flex-1 bg-muted"
              />
              <Button variant="outline" onClick={() => void copy(ready.url)} className="shrink-0">
                {copied ? <Check className="text-emerald-700 dark:text-emerald-300" aria-hidden /> : <Copy aria-hidden />}
                {copied ? 'Copiado' : 'Copiar'}
              </Button>
            </div>

            <p className="text-sm text-muted-foreground">
              {ready.expiresAt
                ? `El enlace caduca el ${formatTimestamp(ready.expiresAt)}.`
                : 'Enlace externo de la factura histórica, sin fecha de caducidad.'}
            </p>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="outline" asChild className="flex-1">
                <a
                  href={message ? buildWhatsAppUrl(message) : undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle data-icon="inline-start" aria-hidden />
                  WhatsApp
                </a>
              </Button>
              <Button variant="outline" asChild className={cn('flex-1')}>
                <a
                  href={
                    message
                      ? buildMailtoUrl({
                          to: props.customerEmail,
                          subject: invoiceSubject(props.fullNumber ?? ''),
                          body: message,
                        })
                      : undefined
                  }
                >
                  <Mail data-icon="inline-start" aria-hidden />
                  Email
                </a>
              </Button>
            </div>
          </div>
        ) : null}

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cerrar</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
