import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Plus, Users } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { CustomerSearch } from '@/features/customers/components/customer-search'
import {
  ESTADOS,
  PAGE_SIZE,
  countAllCustomers,
  listCustomers,
  parseEstado,
  parsePage,
  sanitizeSearch,
  type Estado,
} from '@/features/customers/queries'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Clientes · Alpha3Invoice' }

type SearchParams = Promise<{ q?: string; estado?: string; page?: string }>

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
function listHref(current: { q: string; estado: Estado }, overrides: { page?: number; estado?: Estado } = {}) {
  const params = new URLSearchParams()
  if (current.q) params.set('q', current.q)
  const estado = overrides.estado ?? current.estado
  if (estado !== 'activos') params.set('estado', estado)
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
  }

  const [{ items, total }, allCount] = await Promise.all([
    listCustomers(tenantId, filters),
    countAllCustomers(tenantId),
  ])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  if (filters.page > totalPages) redirect(listHref(filters, { page: totalPages }))

  const from = total === 0 ? 0 : (filters.page - 1) * PAGE_SIZE + 1
  const to = Math.min(filters.page * PAGE_SIZE, total)
  const hasFilters = filters.q !== '' || filters.estado !== 'activos'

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
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
        >
          <Plus className="size-4" aria-hidden />
          Nuevo cliente
        </Link>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CustomerSearch initialQuery={filters.q} />
        <nav aria-label="Filtrar por estado" className="flex gap-1 rounded-lg border border-zinc-200 bg-white p-1 text-sm">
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
            title="Todavía no tienes clientes"
            description="Crea el primero para poder emitir facturas y presupuestos."
          />
        ) : (
          <EmptyState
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

          <div className="flex flex-col gap-3 border-t border-zinc-200 px-4 py-3 text-sm text-zinc-600 sm:flex-row sm:items-center sm:justify-between">
            <p>
              Mostrando {from}–{to} de {total}
            </p>
            <div className="flex items-center gap-2">
              <PageLink
                disabled={filters.page <= 1}
                href={listHref(filters, { page: filters.page - 1 })}
                label="Anterior"
              />
              <span className="px-2 text-zinc-500">
                Página {filters.page} de {totalPages}
              </span>
              <PageLink
                disabled={filters.page >= totalPages}
                href={listHref(filters, { page: filters.page + 1 })}
                label="Siguiente"
              />
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}

function PageLink({ disabled, href, label }: { disabled: boolean; href: string; label: string }) {
  if (disabled) {
    return (
      <span aria-disabled="true" className="rounded-lg px-3 py-1.5 text-zinc-300">
        {label}
      </span>
    )
  }
  return (
    <Link href={href} className="rounded-lg px-3 py-1.5 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900">
      {label}
    </Link>
  )
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-600">
        <Users className="size-5" aria-hidden />
      </span>
      <p className="text-base font-medium text-zinc-900">{title}</p>
      <p className="max-w-sm text-sm text-zinc-500">{description}</p>
    </Card>
  )
}
