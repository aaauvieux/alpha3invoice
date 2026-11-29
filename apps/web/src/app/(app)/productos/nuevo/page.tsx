import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ChevronLeft } from 'lucide-react'
import { ProductForm } from '@/features/products/components/product-form'
import { PRODUCT_CREATE_DEFAULTS } from '@/features/products/form-defaults'
import { listCategoriesForSelect, listSuppliersForSelect, listVatRates } from '@/features/products/queries'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Nuevo producto · Alpha3Invoice' }

export default function NuevoProductoPage() {
  return (
    <Suspense fallback={null}>
      <NuevoProducto />
    </Suspense>
  )
}

async function NuevoProducto() {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const [categories, suppliers, vatRates] = await Promise.all([
    listCategoriesForSelect(tenantId),
    listSuppliersForSelect(tenantId),
    listVatRates(),
  ])

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <Link href="/productos" className="inline-flex items-center gap-1 text-sm text-zinc-600 hover:text-zinc-900">
          <ChevronLeft className="size-4" aria-hidden />
          Productos
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Nuevo producto</h1>
      </div>
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <ProductForm
          mode="create"
          defaults={PRODUCT_CREATE_DEFAULTS}
          categories={categories}
          suppliers={suppliers}
          vatRates={vatRates}
        />
      </div>
    </div>
  )
}
