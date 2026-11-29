import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { FolderTree, Package, Plus } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/empty-state'
import { Pagination } from '@/components/pagination'
import { SearchInput } from '@/components/search-input'
import { CategoryFilter } from '@/features/products/components/category-filter'
import {
  ESTADOS,
  PAGE_SIZE,
  countAllProducts,
  listCategoriesForSelect,
  listProducts,
  parseCategoria,
  parseEstado,
  parsePage,
  sanitizeSearch,
  type Estado,
  type ProductFilters,
} from '@/features/products/queries'
import { round2 } from '@/features/products/pricing'
import { formatCurrency } from '@/lib/format'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Productos · Alpha3Invoice' }

type SearchParams = Promise<{ q?: string; categoria?: string; estado?: string; page?: string }>

export default function ProductosPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <ProductosList searchParams={searchParams} />
    </Suspense>
  )
}

const ESTADO_LABELS: Record<Estado, string> = { activos: 'Activos', inactivos: 'Inactivos', todos: 'Todos' }

// Construye una URL del listado conservando los filtros actuales.
function listHref(current: ProductFilters, overrides: { page?: number; estado?: Estado } = {}) {
  const params = new URLSearchParams()
  if (current.q) params.set('q', current.q)
  if (current.categoria) params.set('categoria', current.categoria)
  const estado = overrides.estado ?? current.estado
  if (estado !== 'activos') params.set('estado', estado)
  if (overrides.page && overrides.page > 1) params.set('page', String(overrides.page))
  const query = params.toString()
  return query ? `/productos?${query}` : '/productos'
}

async function ProductosList({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const raw = await searchParams
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const filters: ProductFilters = {
    q: sanitizeSearch(raw.q),
    categoria: parseCategoria(raw.categoria),
    estado: parseEstado(raw.estado),
    page: parsePage(raw.page),
  }

  const [{ items, total }, allCount, categories] = await Promise.all([
    listProducts(tenantId, filters),
    countAllProducts(tenantId),
    listCategoriesForSelect(tenantId),
  ])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  if (filters.page > totalPages) redirect(listHref(filters, { page: totalPages }))

  const hasFilters = filters.q !== '' || filters.categoria !== '' || filters.estado !== 'activos'

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Productos</h1>
          <p className="text-sm text-zinc-500">
            {allCount === 1 ? '1 producto' : `${allCount} productos`} en el catálogo
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/productos/categorias"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
          >
            <FolderTree className="size-4" aria-hidden />
            Categorías
          </Link>
          <Link
            href="/productos/nuevo"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
          >
            <Plus className="size-4" aria-hidden />
            Nuevo producto
          </Link>
        </div>
      </header>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row">
          <SearchInput
            initialQuery={filters.q}
            placeholder="Buscar por nombre, SKU, código o descripción"
            label="Buscar productos"
          />
          <CategoryFilter value={filters.categoria} categories={categories} />
        </div>
        <nav aria-label="Filtrar por estado" className="flex gap-1 self-start rounded-lg border border-zinc-200 bg-white p-1 text-sm">
          {ESTADOS.map((estado) => {
            const selected = estado === filters.estado
            return (
              <Link
                key={estado}
                href={listHref(filters, { estado, page: 1 })}
                aria-current={selected ? 'true' : undefined}
                className={`rounded-md px-3 py-1.5 ${
                  selected ? 'bg-zinc-900 font-medium text-white' : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                }`}
              >
                {ESTADO_LABELS[estado]}
              </Link>
            )
          })}
        </nav>
      </div>

      {items.length === 0 ? (
        allCount === 0 ? (
          <EmptyState
            icon={Package}
            title="Todavía no tienes productos"
            description="Añade tu primer producto o servicio para usarlo en presupuestos y facturas."
            action={
              <Link href="/productos/nuevo" className="text-sm font-medium text-zinc-900 underline-offset-4 hover:underline">
                Nuevo producto
              </Link>
            }
          />
        ) : (
          <EmptyState
            icon={Package}
            title="Sin resultados"
            description={hasFilters ? 'Prueba con otra búsqueda o cambia los filtros.' : 'No hay productos que mostrar.'}
          />
        )
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-sm">
              <thead className="bg-zinc-50 text-left text-xs font-medium text-zinc-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Nombre</th>
                  <th scope="col" className="px-4 py-3">Categoría</th>
                  <th scope="col" className="px-4 py-3 text-right">Precio (sin IVA)</th>
                  <th scope="col" className="px-4 py-3 text-right">IVA</th>
                  <th scope="col" className="px-4 py-3 text-right">Precio con IVA</th>
                  <th scope="col" className="px-4 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {items.map((product) => {
                  const grossWithoutDiscount = round2(product.unit_price * (1 + product.vat_rate / 100))
                  return (
                    <tr key={product.id} className="relative hover:bg-zinc-50">
                      <td className="px-4 py-3 font-medium text-zinc-900">
                        <Link href={`/productos/${product.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
                          {product.name}
                        </Link>
                        {product.sku ? <span className="block text-xs text-zinc-500">SKU {product.sku}</span> : null}
                      </td>
                      <td className="px-4 py-3 text-zinc-600">{product.category?.name ?? '—'}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-900">{formatCurrency(product.unit_price)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-600">{product.vat_rate} %</td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-900">{formatCurrency(grossWithoutDiscount)}</td>
                      <td className="px-4 py-3">
                        {product.active ? (
                          <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Activo</span>
                        ) : (
                          <span className="inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">Inactivo</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={filters.page} pageSize={PAGE_SIZE} total={total} hrefFor={(page) => listHref(filters, { page })} />
        </Card>
      )}
    </div>
  )
}
