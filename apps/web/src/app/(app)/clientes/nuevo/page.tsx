import { Breadcrumbs } from '@/components/breadcrumbs'
import { PageHeader } from '@/components/page-header'
import { CustomerForm } from '@/features/customers/components/customer-form'

export const metadata = { title: 'Nuevo cliente · Alpha3Invoice' }

export default function NuevoClientePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ label: 'Clientes', href: "/clientes" }, { label: 'Nuevo cliente' }]} />
        <PageHeader title="Nuevo cliente" />
      </div>
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <CustomerForm mode="create" defaults={{ country_code: 'ES' }} />
      </div>
    </div>
  )
}
