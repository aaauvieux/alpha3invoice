'use client'

import { runAction } from '@/lib/action-feedback'
import { useState } from 'react'
import { Copy } from 'lucide-react'
import { duplicateInvoice } from '../actions'

// Crea un borrador copia de la factura. Si falla, muestra el error junto al botón.
export function DuplicateButton({ documentId }: { documentId: string }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleClick() {
    setPending(true)
    setError(null)
    const result = await runAction(() => duplicateInvoice(documentId), 'Documento duplicado.')
    // Si tiene éxito, la action redirige al borrador y esta línea no se ejecuta.
    setPending(false)
    if (!result.ok) setError(result.error)
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={pending}
        className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
      >
        <Copy className="size-4" aria-hidden />
        {pending ? 'Duplicando…' : 'Duplicar como borrador'}
      </button>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </div>
  )
}
