'use client'

import { useFormStatus } from 'react-dom'
import type { ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

// Botón de envío de formulario sobre Button de shadcn. Muestra estado de carga mientras el formulario se envía.
export function SubmitButton({ children, pendingLabel }: { children: ReactNode; pendingLabel?: string }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending} className="w-full" aria-busy={pending || undefined}>
      {pending ? <Loader2 data-icon="inline-start" className="animate-spin" aria-hidden /> : null}
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  )
}
