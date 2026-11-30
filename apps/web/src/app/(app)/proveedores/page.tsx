import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Building2, Plus } from 'lucide-react'
import { Amount, DataTable } from '@/components/data-table'
import { supplierBalances } from '@/features/supplier-payments/queries'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { Pagination } from '@/components/pagination'
import { RowActions } from '@/components/row-actions'
import { SearchInput } from '@/components/search-input'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { countAllSuppliers, listSuppliers, type SupplierListItem } from '@/features/suppliers/queries'
import { SUPPLIER_ESTADOS, SUPPLIER_PAGE_SIZE, parseSupplierEstado, parseSupplierPage, sanitizeSupplierSearch, type SupplierEstado, type SupplierFilters } from '@/features/suppliers/search'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Proveedores · Alpha3Invoice' }

type SearchParams = Promise<{ q?: string; estado?: string; page?: string }>

export default function ProveedoresPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <ProveedoresList searchParams={searchParams} />
    </Suspense>
  )
}

const ESTADO_LABELS: Record<SupplierEstado, string> = { activos: 'Activos', inactivos: 'Inactivos', todos: 'Todos' }

// Construye una URL del listado conservando los filtros actuales.
function listHref(current: SupplierFilters, overrides: { page?: number; estado?: SupplierEstado } = {}) {
  const params = new URLSearchParams()
  if (current.q) params.set('q', current.q)
  const estado = overrides.estado ?? current.estado
  if (estado !== 'activos') params.set('estado', estado)
  if (overrides.page && overrides.page > 1) params.set('page', String(overrides.page))
  const query = params.toString()
  return query ? `/proveedores?${query}` : '/proveedores'
}

async function ProveedoresList({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const raw = await searchParams
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const filters: SupplierFilters = {
    q: sanitizeSupplierSearch(raw.q),
    estado: parseSupplierEstado(raw.estado),
    page: parseSupplierPage(raw.page),
  }

  const [{ items, total }, allCount] = await Promise.all([listSuppliers(tenantId, filters), countAllSuppliers(tenantId)])
  const totalPages = Math.max(1, Math.ceil(total / SUPPLIER_PAGE_SIZE))
  if (filters.page > totalPages) redirect(listHref(filters, { page: totalPages }))

  const hasFilters = filters.q !== '' || filters.estado !== 'activos'
  const balances = await supplierBalances(
    tenantId,
    items.map((item) => item.id)
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Proveedores"
        description={`${allCount === 1 ? '1 proveedor' : `${allCount} proveedores`} en ${active.tenant.legal_name}`}
        actions={
          <Button asChild>
            <Link href="/proveedores/nuevo">
              <Plus data-icon="inline-start" aria-hidden />
              Nuevo proveedor
            </Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput initialQuery={filters.q} placeholder="Buscar por nombre, NIF, email o ciudad" label="Buscar proveedores" />
        <nav aria-label="Filtrar por estado" className="flex gap-1 rounded-lg border border-border bg-card p-1 text-sm">
          {SUPPLIER_ESTADOS.map((estado) => {
            const selected = estado === filters.estado
            return (
              <Link
                key={estado}
                href={listHref(filters, { estado, page: 1 })}
                aria-current={selected ? 'true' : undefined}
                className={`rounded-md px-3 py-1.5 ${selected ? 'bg-brand font-medium text-white' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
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
            icon={Building2}
            title="Todavía no tienes proveedores"
            description="Añade el primero para registrar sus gastos y pagos."
            action={
              <Link href="/proveedores/nuevo" className="text-sm font-medium text-foreground underline-offset-4 hover:underline">
                Nuevo proveedor
              </Link>
            }
          />
        ) : (
          <EmptyState
            icon={Building2}
            title="Sin resultados"
            description={hasFilters ? 'Prueba con otra búsqueda o cambia el filtro de estado.' : 'No hay proveedores que mostrar.'}
          />
        )
      ) : (
        <div className="space-y-3">
          <SuppliersTable items={items} balances={balances} />
          <Card className="overflow-hidden p-0">
            <Pagination page={filters.page} pageSize={SUPPLIER_PAGE_SIZE} total={total} hrefFor={(page) => listHref(filters, { page })} />
          </Card>
        </div>
      )}
    </div>
  )
}

function SuppliersTable({ items, balances }: { items: SupplierListItem[]; balances: Map<string, number> }) {
  return (
    <DataTable
      caption="Listado de proveedores"
      columns={[
        { key: 'nif', header: 'NIF' },
        { key: 'city', header: 'Ciudad' },
        { key: 'email', header: 'Email', hideOnMobile: true },
        { key: 'phone', header: 'Teléfono', hideOnMobile: true },
        { key: 'balance', header: 'Pendiente', align: 'right', hideOnMobile: true },
        { key: 'status', header: 'Estado' },
      ]}
      rows={items.map((supplier) => {
        const status = supplier.active ? (
          <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">Activo</span>
        ) : (
          <span className="inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-slate-400/15 dark:text-slate-200">Inactivo</span>
        )
        return {
          id: supplier.id,
          href: `/proveedores/${supplier.id}`,
          primary: supplier.legal_name,
          cells: {
            nif: supplier.nif ?? '—',
            city: supplier.city ?? '—',
            email: supplier.email ?? '—',
            phone: supplier.phone ?? '—',
            balance: <Amount value={balances.get(supplier.id) ?? 0} />,
            status,
          },
          mobile: { subtitle: supplier.nif ?? supplier.city ?? undefined, status },
          actions: (
            <RowActions
              label={supplier.legal_name}
              items={[
                { label: 'Ver ficha', href: `/proveedores/${supplier.id}` },
                { label: 'Editar', href: `/proveedores/${supplier.id}/editar` },
              ]}
            />
          ),
        }
      })}
      empty={null}
    />
  )
}
