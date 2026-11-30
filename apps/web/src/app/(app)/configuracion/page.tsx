import Link from 'next/link'
import { FileCog, ChevronRight } from 'lucide-react'

export const metadata = { title: 'Configuración · Alpha3Invoice' }

const SECTIONS = [
  {
    href: '/configuracion/documentos',
    title: 'Documentos',
    description: 'Fondo, márgenes, color, pie y logo de las plantillas de factura, y el IVA por defecto.',
    icon: FileCog,
  },
]

export default function ConfiguracionPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Configuración</h1>
        <p className="text-sm text-zinc-500">Ajustes de tu empresa.</p>
      </div>
      <ul className="space-y-3">
        {SECTIONS.map((section) => {
          const Icon = section.icon
          return (
            <li key={section.href}>
              <Link
                href={section.href}
                className="flex items-center gap-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm transition-colors hover:border-zinc-300 hover:bg-zinc-50"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-zinc-900">{section.title}</span>
                  <span className="block text-sm text-zinc-500">{section.description}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-zinc-400" aria-hidden />
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
