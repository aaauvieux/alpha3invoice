'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export const SETTINGS_TABS = [
  { href: '/configuracion/empresa', label: 'Empresa' },
  { href: '/configuracion/documentos', label: 'Documentos' },
  { href: '/configuracion/usuarios', label: 'Usuarios' },
] as const

// Pestañas de primer nivel de Configuración. Son enlaces a subrutas; la activa lleva aria-current="page".
// Con poco ancho la barra se desplaza horizontalmente en lugar de partir las etiquetas.
export function SettingsTabs() {
  const pathname = usePathname()
  return (
    <div className="-mx-4 overflow-x-auto border-b border-zinc-200 px-4 sm:mx-0 sm:px-0">
      <nav aria-label="Secciones de configuración">
        <div role="tablist" className="flex min-w-max gap-1">
          {SETTINGS_TABS.map((tab) => {
            const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`)
            return (
              <Link
                key={tab.href}
                href={tab.href}
                role="tab"
                aria-current={active ? 'page' : undefined}
                className={`-mb-px whitespace-nowrap rounded-t-md border-b-2 px-3.5 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/30 ${
                  active
                    ? 'border-zinc-900 font-medium text-zinc-900'
                    : 'border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-900'
                }`}
              >
                {tab.label}
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
