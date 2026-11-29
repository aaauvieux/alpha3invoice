import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { CustomerForm } from '@/features/customers/components/customer-form'

export const metadata = { title: 'Nuevo cliente · Alpha3Invoice' }

export default function NuevoClientePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <Link href="/clientes" className="inline-flex items-center gap-1 text-sm text-zinc-600 hover:text-zinc-900">
          <ChevronLeft className="size-4" aria-hidden />
          Clientes
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Nuevo cliente</h1>
      </div>
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <CustomerForm mode="create" defaults={{ country_code: 'ES' }} />
      </div>
    </div>
  )
}
