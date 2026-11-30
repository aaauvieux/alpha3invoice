import type { ReactNode } from 'react'
import { PageHeader } from '@/components/page-header'
import { SettingsTabs } from '@/features/configuracion/components/settings-tabs'

// Layout compartido de Configuración. Sólo envuelve las páginas de /configuracion/*;
// /configuracion/documentos/preview es un route handler (PDF) y no pasa por aquí.
export default function ConfiguracionLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="space-y-4">
        <PageHeader title="Configuración" description="Empresa, documentos, impuestos y usuarios de tu cuenta." />
        <SettingsTabs />
      </header>
      {children}
    </div>
  )
}
