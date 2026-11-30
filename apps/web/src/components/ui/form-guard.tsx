'use client'

import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react'
import { useUnsavedChanges } from '@/components/ui/form-layout'

type GuardApi = { markSaved: (outcome?: 'success' | 'error' | 'redirect') => void }

const FormGuardContext = createContext<GuardApi | null>(null)

// Guardia para una página con varios formularios independientes (p. ej. Configuración → Documentos).
// Cada formulario confirma su guardado con useGuardOnSuccess; la guardia avisa si queda algo sin guardar.
export function FormGuard({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const { markSaved } = useUnsavedChanges(ref)
  return (
    <FormGuardContext.Provider value={{ markSaved }}>
      <div ref={ref}>{children}</div>
    </FormGuardContext.Provider>
  )
}

// Marca como guardado el formulario cuando su acción devuelve éxito. Un error no lo cambia.
export function useGuardOnSuccess(state: { success?: string } | null | undefined) {
  const guard = useContext(FormGuardContext)
  useEffect(() => {
    if (state?.success) guard?.markSaved('success')
  }, [state, guard])
}
