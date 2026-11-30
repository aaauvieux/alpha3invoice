'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { applyInput, applySaved, initialDirtyState, shouldConfirmLink, type DirtyState } from '@/lib/unsaved-guard'
import { Card } from '@/components/ui/card'
import { SubmitButton } from '@/components/ui/submit-button'

// Sección de formulario: tarjeta con título y ayuda opcional.
export function FormSection({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <Card className="space-y-5 p-6">
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </Card>
  )
}

// Barra de acciones fija al pie: Cancelar (enlace) y Guardar con estado pendiente.
export function FormActionBar({ cancelHref, submitLabel = 'Guardar', pendingLabel = 'Guardando…', disabled }: { cancelHref: string; submitLabel?: string; pendingLabel?: string; disabled?: boolean }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 flex flex-col-reverse gap-3 border-t border-border bg-background/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:flex-row sm:justify-end sm:px-6">
      <Button variant="ghost" asChild>
        <Link href={cancelHref}>Cancelar</Link>
      </Button>
      <div className="sm:w-48" aria-disabled={disabled || undefined}>
        <SubmitButton pendingLabel={pendingLabel}>{submitLabel}</SubmitButton>
      </div>
    </div>
  )
}

// Resumen de errores al principio del formulario. Cada línea enlaza al campo.
export function FormErrorSummary({ errors, labels }: { errors?: Record<string, string[]>; labels: Record<string, string> }) {
  const entries = Object.entries(errors ?? {}).filter(([, messages]) => messages.length > 0)
  if (entries.length === 0) return null
  return (
    <Alert tone="error">
      <div className="space-y-1">
        <p className="font-medium">Revisa los campos marcados:</p>
        <ul className="list-disc space-y-0.5 pl-5">
          {entries.map(([field, messages]) => (
            <li key={field}>
              <a href={`#${field}`} className="underline underline-offset-4">
                {labels[field] ?? field}
              </a>
              : {messages[0]}
            </li>
          ))}
        </ul>
      </div>
    </Alert>
  )
}

// Lleva el foco al primer campo inválido cada vez que cambian los errores.
export function useFocusFirstInvalid(formRef: RefObject<HTMLElement | null>, errors: unknown) {
  useEffect(() => {
    if (!errors) return
    const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    first?.focus()
  }, [errors, formRef])
}

// Avisa antes de perder cambios sin guardar: al pulsar un enlace interno y al cerrar o recargar la pestaña.
// Los cambios dentro de un elemento con data-guard-ignore (p. ej. la vista previa) no cuentan.
// Sólo markSaved("success") o markSaved("redirect") dan el cambio por guardado; un error lo deja sucio.
export function useUnsavedChanges(formRef: RefObject<HTMLElement | null>, message = 'Tienes cambios sin guardar. ¿Salir de esta página?') {
  const state = useRef<DirtyState>(initialDirtyState())

  useEffect(() => {
    const container = formRef.current
    if (!container) return

    const onChange = (event: Event) => {
      const ignored = event.target instanceof Element && event.target.closest('[data-guard-ignore]') !== null
      state.current = applyInput(state.current, ignored)
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!state.current.dirty) return
      event.preventDefault()
      event.returnValue = ''
    }
    const onClick = (event: MouseEvent) => {
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!(anchor instanceof HTMLAnchorElement)) return
      const confirm = shouldConfirmLink(
        state.current,
        { href: anchor.href, origin: anchor.origin, target: anchor.target },
        { href: window.location.href, origin: window.location.origin }
      )
      if (!confirm) return
      if (!window.confirm(message)) {
        event.preventDefault()
        event.stopPropagation()
      } else {
        state.current = applySaved(state.current, 'redirect')
      }
    }

    container.addEventListener('input', onChange)
    container.addEventListener('change', onChange)
    window.addEventListener('beforeunload', onBeforeUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      container.removeEventListener('input', onChange)
      container.removeEventListener('change', onChange)
      window.removeEventListener('beforeunload', onBeforeUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [formRef, message])

  // Llamar tras un guardado confirmado. Con "error" la guardia se mantiene activa.
  const markSaved = useCallback((outcome: 'success' | 'error' | 'redirect' = 'success') => {
    state.current = applySaved(state.current, outcome)
  }, [])

  return { markSaved }
}
