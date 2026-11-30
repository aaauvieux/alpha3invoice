// Estado de la guardia de cambios sin guardar. Funciones puras: el hook de components/ui/form-layout.tsx las usa.

export type DirtyState = { dirty: boolean }

export const initialDirtyState = (): DirtyState => ({ dirty: false })

// Un cambio del usuario ensucia el formulario, salvo que venga de una zona marcada como ignorada (p. ej. la vista previa).
export function applyInput(state: DirtyState, fromIgnoredArea: boolean): DirtyState {
  if (fromIgnoredArea || state.dirty) return state
  return { dirty: true }
}

// Sólo un guardado confirmado (respuesta de éxito) da el cambio por guardado. Un error lo mantiene sucio.
export function applySaved(state: DirtyState, outcome: 'success' | 'error' | 'redirect'): DirtyState {
  if (outcome === 'error') return state
  return { dirty: false }
}

export type LinkTarget = {
  href: string
  origin: string
  target: string
}

// ¿Debe preguntar la guardia antes de seguir este enlace? Sólo enlaces internos a otra página.
export function shouldConfirmLink(state: DirtyState, link: LinkTarget, current: { href: string; origin: string }): boolean {
  if (!state.dirty) return false
  if (link.target === '_blank') return false
  if (link.origin !== current.origin) return false
  if (link.href === current.href) return false
  return true
}
