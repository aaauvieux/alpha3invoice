'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

const SETTINGS_TABS = [
  { href: '/configuracion/empresa', label: 'Empresa' },
  { href: '/configuracion/documentos', label: 'Documentos' },
  { href: '/configuracion/gastos', label: 'Gastos' },
  { href: '/configuracion/usuarios', label: 'Usuarios' },
] as const

// Pestañas de primer nivel de Configuración sobre Tabs de shadcn. Cada disparador es un enlace a su subruta
// (asChild), así que la navegación sigue siendo por URL y los roles y el teclado (flechas) los aporta Radix.
export function SettingsTabs() {
  const pathname = usePathname()
  const active = SETTINGS_TABS.find((tab) => pathname === tab.href || pathname.startsWith(`${tab.href}/`))?.href ?? ''
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <Tabs value={active}>
        <TabsList variant="line" aria-label="Secciones de configuración" className="min-w-max">
          {SETTINGS_TABS.map((tab) => (
            <TabsTrigger key={tab.href} value={tab.href} asChild>
              <Link href={tab.href} aria-current={tab.href === active ? 'page' : undefined}>
                {tab.label}
              </Link>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  )
}
