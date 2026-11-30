import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Plus, Users } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { SearchInput } from '@/components/search-input'
import { Pagination } from '@/components/pagination'
import { EmptyState } from '@/components/empty-state'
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
import { formatCurrency } from '@/lib/format'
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
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Clientes</h1>
          <p className="text-sm text-zinc-500">
            {allCount === 1 ? '1 cliente' : `${allCount} clientes`} en {active.tenant.legal_name}
          </p>
        </div>
        <Link
          href="/clientes/nuevo"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover"
        >
          <Plus className="size-4" aria-hidden />
          Nuevo cliente
        </Link>
      </header>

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
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-sm">
              <thead className="bg-zinc-50 text-left text-xs font-medium text-zinc-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Nombre / Razón social</th>
                  <th scope="col" className="px-4 py-3">NIF</th>
                  <th scope="col" className="px-4 py-3">Ciudad</th>
                  <th scope="col" className="px-4 py-3">Email</th>
                  <th scope="col" className="px-4 py-3">Teléfono</th>
                  <th scope="col" className="px-4 py-3 text-right">
                    <Link
                      href={listHref(filters, { orden: 'saldo', page: 1 })}
                      aria-current={filters.orden === 'saldo' ? 'true' : undefined}
                      className={filters.orden === 'saldo' ? 'text-zinc-900 underline underline-offset-4' : 'hover:text-zinc-900'}
                    >
                      Saldo
                    </Link>
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">Vencido</th>
                  <th scope="col" className="px-4 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {items.map((customer) => (
                  <tr key={customer.id} className="relative hover:bg-zinc-50">
                    <td className="px-4 py-3 font-medium text-zinc-900">
                      <Link href={`/clientes/${customer.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
                        {customer.legal_name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-zinc-600">{customer.nif ?? '—'}</td>
                    <td className="px-4 py-3 text-zinc-600">{customer.city ?? '—'}</td>
                    <td className="px-4 py-3 text-zinc-600">{customer.email ?? '—'}</td>
                    <td className="px-4 py-3 text-zinc-600">{customer.phone ?? '—'}</td>
                    <td className="num px-4 py-3 text-right text-zinc-900">{formatCurrency(customer.balance)}</td>
                    <td className={`num px-4 py-3 text-right ${customer.overdue > 0 ? 'font-medium text-red-700' : 'text-zinc-400'}`}>
                      {formatCurrency(customer.overdue)}
                    </td>
                    <td className="px-4 py-3">
                      {customer.active ? (
                        <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Activo</span>
                      ) : (
                        <span className="inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">Inactivo</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={filters.page}
            pageSize={PAGE_SIZE}
            total={total}
            hrefFor={(page) => listHref(filters, { page })}
          />
        </Card>
      )}
    </div>
  )
}

