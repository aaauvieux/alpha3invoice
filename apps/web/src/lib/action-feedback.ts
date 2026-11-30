'use client'

// Feedback único de las acciones de servidor: toast de éxito o error (sonner), con los mensajes del servidor.
// Los errores de validación por campo se siguen mostrando en el propio formulario.
import { useEffect } from 'react'
import { toast } from 'sonner'

export type Outcome = { ok: true; message?: string } | { ok: false; error: string }

// Forma habitual del estado de useActionState: éxito en "success" (texto, o true con "message") y error general en "error".
export type ActionState = { success?: string | boolean; message?: string; error?: string; fieldErrors?: unknown } | null | undefined

// Traduce el estado de un formulario a un resultado. Un error con errores de campo no genera toast (ya se ve en el campo).
export function outcomeOf(state: ActionState): Outcome | null {
  if (!state) return null
  if (state.error && !state.fieldErrors) return { ok: false, error: state.error }
  if (state.success) return { ok: true, message: typeof state.success === 'string' ? state.success : state.message }
  return null
}

// Muestra el resultado. Sin mensaje de éxito del servidor se usa el de respaldo.
export function notify(outcome: Outcome, successFallback = 'Cambios guardados.'): void {
  if (outcome.ok) toast.success(outcome.message ?? successFallback)
  else toast.error(outcome.error)
}

// Hook para formularios con useActionState: avisa una sola vez por cada nuevo estado.
export function useActionFeedback(state: ActionState, successFallback?: string): void {
  useEffect(() => {
    const outcome = outcomeOf(state)
    if (outcome) notify(outcome, successFallback)
  }, [state, successFallback])
}

// Ejecuta una acción llamada desde código (no desde un formulario) y avisa del resultado.
export async function runAction<T extends Outcome>(action: () => Promise<T>, successFallback?: string): Promise<T> {
  const result = await action()
  notify(result, successFallback)
  return result
}
