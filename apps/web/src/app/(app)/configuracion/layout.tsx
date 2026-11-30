import type { ReactNode } from 'react'
import { SettingsTabs } from '@/features/configuracion/components/settings-tabs'

// Layout compartido de Configuración. Sólo envuelve las páginas de /configuracion/*;
// /configuracion/documentos/preview es un route handler (PDF) y no pasa por aquí.
export default function ConfiguracionLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Configuración</h1>
        <SettingsTabs />
      </header>
      {children}
    </div>
  )
}
