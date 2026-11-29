import { Suspense, type ReactNode } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ChevronLeft, Pencil, Power } from 'lucide-react'
import * as z from 'zod'
import { Alert } from '@/components/ui/alert'
import { Card } from '@/components/ui/card'
import { DeleteProductDialog } from '@/features/products/components/delete-product-dialog'
import { toggleProductActive } from '@/features/products/actions'
import { previewPrices } from '@/features/products/pricing'
import { getProduct } from '@/features/products/queries'
import { formatCurrency } from '@/lib/format'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Producto · Alpha3Invoice' }

type Params = Promise<{ id: string }>
type SearchParams = Promise<{ creado?: string; guardado?: string; estado?: string; error?: string }>

export default function ProductoFichaPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <ProductoFicha params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function ProductoFicha({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await connection()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()

  const active = await getActiveTenant()
  if (!active) redirect('/')

  const product = await getProduct(active.tenant.id, id)
  if (!product) notFound()

  const flash = flashMessage(await searchParams)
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
        <Link href="/productos" className="inline-flex items-center gap-1 text-sm text-zinc-600 hover:text-zinc-900">
          <ChevronLeft className="size-4" aria-hidden />
          Productos
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">{product.name}</h1>
              {product.active ? (
                <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Activo</span>
              ) : (
                <span className="inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">Inactivo</span>
              )}
            </div>
            <p className="text-sm text-zinc-500">
              {product.category?.name ? `Categoría ${product.category.name}` : 'Sin categoría'}
              {product.sku ? ` · SKU ${product.sku}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/productos/${product.id}/editar`}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              <Pencil className="size-4" aria-hidden />
              Editar
            </Link>
            <form action={toggleProductActive}>
              <input type="hidden" name="id" value={product.id} />
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                <Power className="size-4" aria-hidden />
                {product.active ? 'Desactivar' : 'Activar'}
              </button>
            </form>
            <DeleteProductDialog id={product.id} name={product.name} />
          </div>
        </div>
      </div>

      {flash ? <Alert tone={flash.tone}>{flash.text}</Alert> : null}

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

function flashMessage(params: { creado?: string; guardado?: string; estado?: string; error?: string }):
  | { tone: 'success' | 'error'; text: string }
  | null {
  if (params.creado === '1') return { tone: 'success', text: 'Producto creado correctamente.' }
  if (params.guardado === '1') return { tone: 'success', text: 'Cambios guardados.' }
  if (params.estado === 'activado') return { tone: 'success', text: 'Producto activado.' }
  if (params.estado === 'desactivado') return { tone: 'success', text: 'Producto desactivado.' }
  if (params.error === 'estado') return { tone: 'error', text: 'No se pudo cambiar el estado del producto.' }
  return null
}
