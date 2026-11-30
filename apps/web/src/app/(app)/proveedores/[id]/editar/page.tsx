import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import * as z from 'zod'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { PageHeader } from '@/components/page-header'
import { SupplierForm } from '@/features/suppliers/components/supplier-form'
import { getSupplier } from '@/features/suppliers/queries'
import { toSupplierFormDefaults } from '@/features/suppliers/form-defaults'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Editar proveedor · Alpha3Invoice' }

export default async function EditarProveedorPage({ params }: { params: Promise<{ id: string }> }) {
  await connection()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const active = await getActiveTenant()
  if (!active) redirect('/')

  const supplier = await getSupplier(active.tenant.id, id)
  if (!supplier) notFound()

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-3">
        <Breadcrumbs
          items={[
            { label: 'Proveedores', href: '/proveedores' },
            { label: supplier.legal_name, href: `/proveedores/${supplier.id}` },
            { label: 'Editar' },
          ]}
        />
        <PageHeader title="Editar proveedor" />
      </div>
      <SupplierForm mode="edit" id={supplier.id} defaults={toSupplierFormDefaults(supplier)} />
    </div>
  )
}
