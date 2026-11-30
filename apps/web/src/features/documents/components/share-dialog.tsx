'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Link2, Mail, MessageCircle } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { formatTimestamp } from '@/lib/dates'
import { createInvoiceShareLink } from '../share/actions'
import { DEFAULT_SHARE_DAYS, SHARE_DAY_OPTIONS, type ShareDays } from '../share/days'
import { buildMailtoUrl, buildShareMessage, buildWhatsAppUrl, invoiceSubject } from '../share/message'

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
  const dialogRef = useRef<HTMLDialogElement>(null)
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
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
      >
        <Link2 className="size-4" aria-hidden />
        Compartir
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="share-title"
        className="w-[calc(100%-2rem)] max-w-lg rounded-xl border border-zinc-200 bg-white p-0 shadow-xl backdrop:bg-zinc-900/30"
      >
        <div className="space-y-5 p-6">
          <div className="space-y-1">
            <h2 id="share-title" className="text-lg font-semibold text-zinc-900">Compartir factura</h2>
            <p className="text-sm text-zinc-600">
              Genera un enlace temporal de descarga. Cualquiera que lo tenga podrá abrir el PDF hasta que caduque.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex-1 space-y-1.5">
              <span className="block text-sm font-medium text-zinc-800">Validez</span>
              <select
                value={days}
                onChange={(event) => setDays(Number(event.target.value) as ShareDays)}
                className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
              >
                {SHARE_DAY_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option} días
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => void generate()}
              disabled={share.status === 'loading'}
              className="rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              {share.status === 'loading' ? 'Generando…' : 'Generar enlace'}
            </button>
          </div>

          {share.status === 'error' ? <Alert tone="error">{share.message}</Alert> : null}

          {ready ? (
            <div className="space-y-4">
              <div className="flex gap-2">
                <input
                  readOnly
                  value={ready.url}
                  aria-label="Enlace de la factura"
                  onFocus={(event) => event.currentTarget.select()}
                  className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-700"
                />
                <button
                  type="button"
                  onClick={() => void copy(ready.url)}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  {copied ? <Check className="size-4 text-emerald-700" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                  {copied ? 'Copiado' : 'Copiar'}
                </button>
              </div>

              <p className="text-sm text-zinc-600">
                {ready.expiresAt
                  ? `El enlace caduca el ${formatTimestamp(ready.expiresAt)}.`
                  : 'Enlace externo de la factura histórica, sin fecha de caducidad.'}
              </p>

              <div className="flex flex-col gap-2 sm:flex-row">
                <a
                  href={message ? buildWhatsAppUrl(message) : undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  <MessageCircle className="size-4" aria-hidden />
                  WhatsApp
                </a>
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
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  <Mail className="size-4" aria-hidden />
                  Email
                </a>
              </div>
            </div>
          ) : null}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
            >
              Cerrar
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}

