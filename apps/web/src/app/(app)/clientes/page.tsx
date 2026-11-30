import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Plus, Users } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { SearchInput } from '@/components/search-input'
import { Pagination } from '@/components/pagination'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { Amount, DataTable } from '@/components/data-table'
import { RowActions } from '@/components/row-actions'
import {
  ESTADOS,
  PAGE_SIZE,
  countAllCustomers,
  listCustomers,
  parseEstado,
  parseOrden,
  parsePage,
  sanitizeSearch,
  type Estado,
  type Orden,
} from '@/features/customers/queries'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Clientes · Alpha3Invoice' }

type SearchParams = Promise<{ q?: string; estado?: string; page?: string; saldo?: string; orden?: string }>

export default function ClientesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <ClientesList searchParams={searchParams} />
    </Suspense>
  )
}

const ESTADO_LABELS: Record<Estado, string> = {
  activos: 'Activos',
  inactivos: 'Inactivos',
  todos: 'Todos',
}

// Construye una URL del listado conservando los filtros actuales.
type ListState = { q: string; estado: Estado; conSaldo: boolean; orden: Orden }

function listHref(current: ListState, overrides: { page?: number; estado?: Estado; conSaldo?: boolean; orden?: Orden } = {}) {
  const params = new URLSearchParams()
  if (current.q) params.set('q', current.q)
  const estado = overrides.estado ?? current.estado
  if (estado !== 'activos') params.set('estado', estado)
  const conSaldo = overrides.conSaldo ?? current.conSaldo
  if (conSaldo) params.set('saldo', '1')
  const orden = overrides.orden ?? current.orden
  if (orden !== 'nombre') params.set('orden', orden)
  if (overrides.page && overrides.page > 1) params.set('page', String(overrides.page))
  const query = params.toString()
  return query ? `/clientes?${query}` : '/clientes'
}

async function ClientesList({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const raw = await searchParams
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const filters = {
    q: sanitizeSearch(raw.q),
    estado: parseEstado(raw.estado),
    page: parsePage(raw.page),
    conSaldo: raw.saldo === '1',
    orden: parseOrden(raw.orden),
  }

  const [{ items, total }, allCount] = await Promise.all([
    listCustomers(tenantId, filters),
    countAllCustomers(tenantId),
  ])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  if (filters.page > totalPages) redirect(listHref(filters, { page: totalPages }))

  const hasFilters = filters.q !== '' || filters.estado !== 'activos' || filters.conSaldo

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clientes"
        description={`${allCount === 1 ? '1 cliente' : `${allCount} clientes`} en ${active.tenant.legal_name}`}
        actions={
          <Link
            href="/clientes/nuevo"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover"
          >
            <Plus className="size-4" aria-hidden />
            Nuevo cliente
          </Link>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          initialQuery={filters.q}
          placeholder="Buscar por nombre, NIF, email o ciudad"
          label="Buscar clientes"
        />
        <div className="flex flex-wrap items-center gap-2">
        <Link
          href={listHref(filters, { conSaldo: !filters.conSaldo, page: 1 })}
          aria-pressed={filters.conSaldo}
          className={`rounded-lg border px-3 py-2 text-sm ${filters.conSaldo ? 'border-brand bg-brand/10 font-medium text-brand' : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100'}`}
        >
          Con saldo pendiente
        </Link>
        <nav aria-label="Filtrar por estado" className="flex gap-1 rounded-lg border border-zinc-200 bg-white p-1 text-sm">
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
      </div>

      {items.length === 0 ? (
        allCount === 0 ? (
          <EmptyState
            icon={Users}
            title="Todavía no tienes clientes"
            description="Crea el primero para poder emitir facturas y presupuestos."
          />
        ) : (
          <EmptyState
            icon={Users}
            title="Sin resultados"
            description={hasFilters ? 'Prueba con otra búsqueda o cambia el filtro de estado.' : 'No hay clientes que mostrar.'}
          />
        )
      ) : (
        <div className="space-y-3">
          <DataTable
            caption="Listado de clientes"
            columns={[
              { key: 'nif', header: 'NIF' },
              { key: 'city', header: 'Ciudad' },
              { key: 'email', header: 'Email', hideOnMobile: true },
              { key: 'phone', header: 'Teléfono', hideOnMobile: true },
              { key: 'balance', header: 'Saldo', align: 'right' },
              { key: 'overdue', header: 'Vencido', align: 'right' },
              { key: 'status', header: 'Estado' },
            ]}
            rows={items.map((customer) => ({
              id: customer.id,
              href: `/clientes/${customer.id}`,
              primary: customer.legal_name,
              cells: {
                nif: customer.nif ?? '—',
                city: customer.city ?? '—',
                email: customer.email ?? '—',
                phone: customer.phone ?? '—',
                balance: <Amount value={customer.balance} />,
                overdue: customer.overdue > 0 ? <span className="num font-medium text-destructive"><Amount value={customer.overdue} /></span> : <Amount value={0} />,
                status: customer.active ? (
                  <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">Activo</span>
                ) : (
                  <span className="inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-slate-400/15 dark:text-slate-200">Inactivo</span>
                ),
              },
              mobile: {
                subtitle: customer.nif ?? customer.city ?? undefined,
                amount: <Amount value={customer.balance} />,
                status: customer.active ? <span className="text-xs text-emerald-700">Activo</span> : <span className="text-xs text-zinc-600">Inactivo</span>,
              },
              actions: (
                <RowActions
                  label={customer.legal_name}
                  items={[
                    { label: 'Ver ficha', href: `/clientes/${customer.id}` },
                    { label: 'Editar', href: `/clientes/${customer.id}/editar` },
                  ]}
                />
              ),
            }))}
            empty={null}
          />
          <Card className="overflow-hidden p-0">
            <Pagination
              page={filters.page}
              pageSize={PAGE_SIZE}
              total={total}
              hrefFor={(page) => listHref(filters, { page })}
            />
          </Card>
        </div>
      )}
    </div>
  )
}

