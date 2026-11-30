'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Link2, Mail, MessageCircle } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { inputClass } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatTimestamp } from '@/lib/dates'
import { buildMailtoUrl, buildWhatsAppUrl } from '../../documents/share/message'
import { DEFAULT_SHARE_DAYS, SHARE_DAY_OPTIONS, type ShareDays } from '../../documents/share/days'
import { createStatementShareLink } from '../actions'
import { buildStatementMessage, statementSubject } from '../message'

export type StatementShareDialogProps = {
  customerId: string
  // Parámetros del periodo tal como están en la URL de la ficha.
  periodo: string
  desde: string
  hasta: string
  customerName: string | null
  customerEmail: string | null
  companyName: string
  generatedOn: string
  closing: number
}

type ShareState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; url: string; expiresAt: Date }
  | { status: 'error'; message: string }

const COPY_FEEDBACK_MS = 2000

// Compartir el estado de cuenta: genera el PDF, guarda una copia y un enlace temporal.
export function StatementShareDialog(props: StatementShareDialogProps) {
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [days, setDays] = useState<ShareDays>(DEFAULT_SHARE_DAYS)
  const [share, setShare] = useState<ShareState>({ status: 'idle' })
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current)
    }
  }, [])

  async function generate() {
    setShare({ status: 'loading' })
    setCopied(false)
    const result = await createStatementShareLink({
      customerId: props.customerId,
      periodo: props.periodo,
      desde: props.desde,
      hasta: props.hasta,
      days,
    })
    if (!result.ok) {
      setShare({ status: 'error', message: result.error })
      return
    }
    setShare({ status: 'ready', url: result.url, expiresAt: new Date(result.expiresAt) })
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
    ? buildStatementMessage({
        customerName: props.customerName,
        generatedOn: props.generatedOn,
        closing: props.closing,
        url: ready.url,
        expiresText: formatTimestamp(ready.expiresAt),
        companyName: props.companyName,
      })
    : null

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Link2 data-icon="inline-start" aria-hidden />
          Compartir
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Compartir estado de cuenta</DialogTitle>
          <DialogDescription>
            Genera una copia del estado de este periodo y un enlace temporal de descarga.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="statement-days">Validez</Label>
            <select id="statement-days" value={days} onChange={(event) => setDays(Number(event.target.value) as ShareDays)} className={inputClass}>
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
                aria-label="Enlace del estado de cuenta"
                onFocus={(event) => event.currentTarget.select()}
                className="min-w-0 flex-1 bg-muted"
              />
              <Button variant="outline" onClick={() => void copy(ready.url)} className="shrink-0">
                {copied ? <Check className="text-emerald-700 dark:text-emerald-300" aria-hidden /> : <Copy aria-hidden />}
                {copied ? 'Copiado' : 'Copiar'}
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">El enlace caduca el {formatTimestamp(ready.expiresAt)}.</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="outline" asChild className="flex-1">
                <a href={message ? buildWhatsAppUrl(message) : undefined} target="_blank" rel="noopener noreferrer">
                  <MessageCircle data-icon="inline-start" aria-hidden />
                  WhatsApp
                </a>
              </Button>
              <Button variant="outline" asChild className="flex-1">
                <a
                  href={
                    message
                      ? buildMailtoUrl({
                          to: props.customerEmail,
                          subject: statementSubject(props.generatedOn),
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
