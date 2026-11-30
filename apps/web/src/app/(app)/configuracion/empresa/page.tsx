import { Building2 } from 'lucide-react'

export const metadata = { title: 'Empresa · Configuración · Alpha3Invoice' }

export default function EmpresaPage() {
  return (
    <section className="flex flex-col items-start gap-4 rounded-xl border border-dashed border-zinc-300 bg-white p-8">
      <span className="flex size-10 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
        <Building2 className="size-5" aria-hidden />
      </span>
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-zinc-900">Próximamente</h2>
        <p className="text-sm text-zinc-500">Datos fiscales, dirección y contacto de la empresa.</p>
      </div>
    </section>
  )
}
