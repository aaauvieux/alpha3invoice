import { Suspense } from 'react'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import * as z from 'zod'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { PageHeader } from '@/components/page-header'
import { ProductForm } from '@/features/products/components/product-form'
import { toProductDefaults } from '@/features/products/form-defaults'
import { getProduct, listCategoriesForSelect, listSuppliersForSelect, listVatRates } from '@/features/products/queries'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Editar producto · Alpha3Invoice' }

export default function EditarProductoPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <EditarProducto params={params} />
    </Suspense>
  )
}

async function EditarProducto({ params }: { params: Promise<{ id: string }> }) {
  await connection()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()

  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const product = await getProduct(tenantId, id)
  if (!product) notFound()

  const [categories, suppliers, vatRates] = await Promise.all([
    listCategoriesForSelect(tenantId),
    listSuppliersForSelect(tenantId),
    listVatRates(),
  ])

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ label: 'Productos', href: '/productos' }, { label: product.name, href: `/productos/${product.id}` }, { label: 'Editar' }]} />
        <PageHeader title="Editar producto" description="Datos, precio y catálogo. Los cambios afectan a los documentos nuevos, no a los emitidos." />
      </div>
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <ProductForm
          mode="edit"
          id={product.id}
          defaults={toProductDefaults(product)}
          categories={categories}
          suppliers={suppliers}
          vatRates={vatRates}
        />
      </div>
    </div>
  )
}
