import { Suspense, type ReactNode } from 'react'
import Link from 'next/link'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Pencil, Power } from 'lucide-react'
import * as z from 'zod'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { DeleteProductDialog } from '@/features/products/components/delete-product-dialog'
import { ProductHeaderMenu } from '@/features/products/components/product-header-menu'
import { toggleProductActive } from '@/features/products/actions'
import { previewPrices } from '@/features/products/pricing'
import { getProduct } from '@/features/products/queries'
import { formatCurrency } from '@/lib/format'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Producto · Alpha3Invoice' }

type Params = Promise<{ id: string }>

export default function ProductoFichaPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={null}>
      <ProductoFicha params={params} />
    </Suspense>
  )
}

async function ProductoFicha({ params }: { params: Params }) {
  await connection()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()

  const active = await getActiveTenant()
  if (!active) redirect('/')

  const product = await getProduct(active.tenant.id, id)
  if (!product) notFound()

  const prices = previewPrices({
    unitPrice: product.unit_price,
    discountPct: product.discount_pct,
    vatRate: product.vat_rate,
  })
  // Sólo se muestra la imagen si es una URL absoluta http(s). No hay subida todavía.
  const imageUrl = product.image_path && /^https?:\/\//.test(product.image_path) ? product.image_path : null

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ label: 'Productos', href: '/productos' }, { label: product.name }]} />
        <PageHeader
          title={product.name}
          description={
            <span className="flex flex-wrap items-center gap-2">
              {product.active ? (
                <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">Activo</span>
              ) : (
                <span className="inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-slate-400/15 dark:text-slate-200">Inactivo</span>
              )}
              <span>
                {product.category?.name ? `Categoría ${product.category.name}` : 'Sin categoría'}
                {product.sku ? ` · SKU ${product.sku}` : ''}
              </span>
            </span>
          }
          primary={
            <Button asChild>
              <Link href={`/productos/${product.id}/editar`}>
                <Pencil data-icon="inline-start" aria-hidden />
                Editar
              </Link>
            </Button>
          }
          mobileMenu={<ProductHeaderMenu id={product.id} name={product.name} active={product.active} />}
          actions={
            <>
              <form action={toggleProductActive}>
                <input type="hidden" name="id" value={product.id} />
                <Button variant="outline" type="submit">
                  <Power data-icon="inline-start" aria-hidden />
                  {product.active ? 'Desactivar' : 'Activar'}
                </Button>
              </form>
              <DeleteProductDialog id={product.id} name={product.name} />
            </>
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-6 p-6 lg:col-span-2">
          <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
            <Field label="Descripción" value={product.description} className="sm:col-span-2" multiline />
            <Field label="Unidad" value={product.unit} />
            <Field label="Stock mínimo" value={product.min_stock === null ? null : String(product.min_stock)} />
            <Field label="SKU" value={product.sku} />
            <Field label="Código de barras" value={product.barcode} mono />
          </dl>
        </Card>

        <Card className="space-y-5 p-6">
          <h2 className="text-sm font-semibold text-zinc-900">Precios</h2>
          <dl className="space-y-4">
            <Money label="Precio sin IVA" value={formatCurrency(product.unit_price)} />
            <Money label={`IVA ${product.vat_rate} %`} value={formatCurrency(prices.grossWithoutDiscount)} hint="Precio base con IVA" />
            <Money label={`Descuento ${product.discount_pct} %`} value={formatCurrency(prices.netPrice)} hint="Precio sin IVA tras descuento" />
            <Money label="Precio final con IVA" value={formatCurrency(prices.grossPrice)} strong />
          </dl>
          {imageUrl ? (
            <div className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
              {/* URL externa sin configuración de next/image: se usa <img> nativo. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl} alt={product.name} className="aspect-square w-full object-cover" />
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  )
}

function Field({
  label,
  value,
  className = '',
  mono = false,
  multiline = false,
}: {
  label: string
  value: string | null
  className?: string
  mono?: boolean
  multiline?: boolean
}) {
  const content: ReactNode = value ? (
    <span className={`${multiline ? 'whitespace-pre-line' : ''} ${mono ? 'font-mono tabular-nums' : ''} text-zinc-900`}>{value}</span>
  ) : (
    <span className="text-zinc-400">—</span>
  )
  return (
    <div className={`space-y-1 ${className}`}>
      <dt className="text-sm text-zinc-500">{label}</dt>
      <dd className="text-sm">{content}</dd>
    </div>
  )
}

function Money({ label, value, hint, strong = false }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <div>
        <dt className="text-sm text-zinc-500">{label}</dt>
        {hint ? <p className="text-xs text-zinc-400">{hint}</p> : null}
      </div>
      <dd className={`tabular-nums ${strong ? 'text-lg font-semibold text-zinc-900' : 'text-sm text-zinc-800'}`}>{value}</dd>
    </div>
  )
}

