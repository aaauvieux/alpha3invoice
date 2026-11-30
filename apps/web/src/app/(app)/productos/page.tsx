import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { FolderTree, Package, Plus } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/empty-state'
import { Pagination } from '@/components/pagination'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Amount, DataTable } from '@/components/data-table'
import { RowActions } from '@/components/row-actions'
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
      <PageHeader
        title="Productos"
        description={`${allCount === 1 ? '1 producto' : `${allCount} productos`} en el catálogo`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/productos/categorias">
                <FolderTree data-icon="inline-start" aria-hidden />
                Categorías
              </Link>
            </Button>
            <Button asChild>
              <Link href="/productos/nuevo">
                <Plus data-icon="inline-start" aria-hidden />
                Nuevo producto
              </Link>
            </Button>
          </>
        }
      />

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
                  selected ? 'bg-brand font-medium text-white' : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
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
        <div className="space-y-3">
          <DataTable
            caption="Listado de productos"
            columns={[
              { key: 'category', header: 'Categoría' },
              { key: 'price', header: 'Precio (sin IVA)', align: 'right' },
              { key: 'vat', header: 'IVA', align: 'right', hideOnMobile: true },
              { key: 'gross', header: 'Precio con IVA', align: 'right', hideOnMobile: true },
              { key: 'status', header: 'Estado' },
            ]}
            rows={items.map((product) => {
              const grossWithoutDiscount = round2(product.unit_price * (1 + product.vat_rate / 100))
              const status = product.active ? (
                <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">Activo</span>
              ) : (
                <span className="inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-slate-400/15 dark:text-slate-200">Inactivo</span>
              )
              return {
                id: product.id,
                href: `/productos/${product.id}`,
                primary: product.name,
                cells: {
                  category: product.category?.name ?? '—',
                  price: <Amount value={product.unit_price} />,
                  vat: `${product.vat_rate} %`,
                  gross: <Amount value={grossWithoutDiscount} />,
                  status,
                },
                mobile: {
                  subtitle: [product.category?.name, product.sku ? `SKU ${product.sku}` : null].filter(Boolean).join(' · ') || undefined,
                  amount: <Amount value={product.unit_price} />,
                  status,
                },
                actions: <RowActions label={product.name} items={[{ label: 'Ver ficha', href: `/productos/${product.id}` }, { label: 'Editar', href: `/productos/${product.id}/editar` }]} />,
              }
            })}
            empty={null}
          />
          <Card className="overflow-hidden p-0">
            <Pagination page={filters.page} pageSize={PAGE_SIZE} total={total} hrefFor={(page) => listHref(filters, { page })} />
          </Card>
        </div>
      )}
    </div>
  )
}
