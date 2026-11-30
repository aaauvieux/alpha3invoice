import { Breadcrumbs } from '@/components/breadcrumbs'
import { PageHeader } from '@/components/page-header'
import { SupplierForm } from '@/features/suppliers/components/supplier-form'

export const metadata = { title: 'Nuevo proveedor · Alpha3Invoice' }

export default function NuevoProveedorPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ label: 'Proveedores', href: '/proveedores' }, { label: 'Nuevo proveedor' }]} />
        <PageHeader title="Nuevo proveedor" description="Solo la razón social es obligatoria; el NIF se puede completar después." />
      </div>
      <SupplierForm mode="create" defaults={{ country_code: 'ES', payment_terms: '' }} />
    </div>
  )
}
