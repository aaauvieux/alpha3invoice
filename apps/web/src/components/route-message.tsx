'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { ArrowLeft, RotateCcw, SearchX, TriangleAlert } from 'lucide-react'
import { CircuitPattern } from '@/components/brand/circuit-pattern'
import { Button } from '@/components/ui/button'

// Pantalla de error de marca para error.tsx. Reintenta la ruta y ofrece volver al inicio.
export function RouteError({ error, reset, backHref = '/dashboard' }: { error: Error & { digest?: string }; reset: () => void; backHref?: string }) {
  useEffect(() => {
    // El mensaje técnico no se muestra al usuario; sólo queda en la consola.
    console.error('route error', error.digest ?? error.name)
  }, [error])
  return (
    <MessagePanel
      icon={TriangleAlert}
      title="Algo no ha salido bien"
      description="No hemos podido cargar esta página. Inténtalo de nuevo; si sigue fallando, vuelve al inicio."
      primary={
        <Button onClick={() => reset()}>
          <RotateCcw data-icon="inline-start" aria-hidden />
          Reintentar
        </Button>
      }
      secondary={
        <Button variant="outline" asChild>
          <Link href={backHref}>
            <ArrowLeft data-icon="inline-start" aria-hidden />
            Volver al inicio
          </Link>
        </Button>
      }
    />
  )
}

// Pantalla de "no encontrado" de marca para not-found.tsx.
export function RouteNotFound({ backHref = '/dashboard', backLabel = 'Volver al inicio' }: { backHref?: string; backLabel?: string }) {
  return (
    <MessagePanel
      icon={SearchX}
      title="No encontramos esta página"
      description="Puede que el enlace esté roto o que el registro ya no exista."
      primary={
        <Button asChild>
          <Link href={backHref}>
            <ArrowLeft data-icon="inline-start" aria-hidden />
            {backLabel}
          </Link>
        </Button>
      }
    />
  )
}

function MessagePanel({
  icon: Icon,
  title,
  description,
  primary,
  secondary,
}: {
  icon: typeof TriangleAlert
  title: string
  description: string
  primary: React.ReactNode
  secondary?: React.ReactNode
}) {
  return (
    <section className="relative isolate mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-5 overflow-hidden rounded-2xl px-6 py-16 text-center">
      <CircuitPattern className="pointer-events-none absolute inset-0 -z-10 text-brand/[0.08]" />
      <span className="flex size-12 items-center justify-center rounded-full bg-brand-gradient text-white" aria-hidden>
        <Icon className="size-5" />
      </span>
      <div className="space-y-2">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {primary}
        {secondary}
      </div>
    </section>
  )
}
