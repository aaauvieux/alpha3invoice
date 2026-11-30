import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Plus, Receipt } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Card } from '@/components/ui/card'
import { Pagination } from '@/components/pagination'
import { SearchInput } from '@/components/search-input'
import { EmptyState } from '@/components/empty-state'
import { LegacyBadge, StatusBadge } from '@/features/documents/components/status-badge'
import {
  ESTADOS_FACTURA,
  PAGE_SIZE,
  listCustomerOptions,
  listInvoices,
  parseDateParam,
  parseEstadoFactura,
  parsePage,
  parseUuidParam,
  sanitizeSearch,
  sumInvoices,
  type EstadoFactura,
  type InvoiceFilters,
} from '@/features/documents/queries'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly } from '@/lib/dates'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Facturas · Alpha3Invoice' }

type SearchParams = Promise<{
  q?: string
  estado?: string
  desde?: string
  hasta?: string
  cliente?: string
  page?: string
  eliminada?: string
}>

export default function FacturasPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <FacturasList searchParams={searchParams} />
    </Suspense>
  )
}

const ESTADO_LABELS: Record<EstadoFactura, string> = {
  borradores: 'Borradores',
  emitidas: 'Emitidas',
  todas: 'Todas',
}

// Construye una URL del listado conservando los filtros actuales.
function listHref(current: InvoiceFilters, overrides: { page?: number; estado?: EstadoFactura } = {}) {
  const params = new URLSearchParams()
  if (current.q) params.set('q', current.q)
  const estado = overrides.estado ?? current.estado
  if (estado !== 'todas') params.set('estado', estado)
  if (current.desde) params.set('desde', current.desde)
  if (current.hasta) params.set('hasta', current.hasta)
  if (current.cliente) params.set('cliente', current.cliente)
  if (overrides.page && overrides.page > 1) params.set('page', String(overrides.page))
  const query = params.toString()
  return query ? `/facturas?${query}` : '/facturas'
}

async function FacturasList({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const raw = await searchParams
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const filters: InvoiceFilters = {
    q: sanitizeSearch(raw.q),
    estado: parseEstadoFactura(raw.estado),
    desde: parseDateParam(raw.desde),
    hasta: parseDateParam(raw.hasta),
    cliente: parseUuidParam(raw.cliente),
    page: parsePage(raw.page),
  }

  const [{ items, total, balances }, sums, customers] = await Promise.all([
    listInvoices(tenantId, filters),
    sumInvoices(tenantId, filters),
    listCustomerOptions(tenantId),
  ])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  if (filters.page > totalPages) redirect(listHref(filters, { page: totalPages }))

  const hasFilters = filters.q !== '' || filters.estado !== 'todas' || filters.desde !== '' || filters.hasta !== '' || filters.cliente !== ''

  return (
    <div className="space-y-6">
      {raw.eliminada === '1' ? <Alert tone="success">Borrador eliminado.</Alert> : null}

      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Facturas</h1>
          <p className="text-sm text-zinc-500">
            {sums.count === 1 ? '1 factura' : `${sums.count} facturas`} en el listado
          </p>
        </div>
        <Link
          href="/facturas/nueva"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
        >
          <Plus className="size-4" aria-hidden />
          Nueva factura
        </Link>
      </header>

      <div className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput
            initialQuery={filters.q}
            placeholder="Buscar por número o cliente"
            label="Buscar facturas"
          />
          <nav aria-label="Filtrar por estado" className="flex gap-1 self-start rounded-lg border border-zinc-200 bg-white p-1 text-sm">
            {ESTADOS_FACTURA.map((estado) => {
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

        {/* Filtros de fecha y cliente: formulario GET, sin JavaScript. */}
        <form method="get" action="/facturas" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[auto_auto_1fr_auto]">
          {filters.q ? <input type="hidden" name="q" value={filters.q} /> : null}
          {filters.estado !== 'todas' ? <input type="hidden" name="estado" value={filters.estado} /> : null}
          <label className="flex items-center gap-2 text-sm text-zinc-600">
            Desde
            <input type="date" name="desde" defaultValue={filters.desde} className="rounded-lg border border-zinc-300 px-2.5 py-2 text-sm text-zinc-900" />
          </label>
          <label className="flex items-center gap-2 text-sm text-zinc-600">
            Hasta
            <input type="date" name="hasta" defaultValue={filters.hasta} className="rounded-lg border border-zinc-300 px-2.5 py-2 text-sm text-zinc-900" />
          </label>
          <select name="cliente" defaultValue={filters.cliente} aria-label="Filtrar por cliente" className="min-w-0 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900">
            <option value="">Todos los clientes</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.legal_name}
              </option>
            ))}
          </select>
          <button type="submit" className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50">
            Aplicar
          </button>
        </form>
      </div>

      {items.length === 0 ? (
        hasFilters ? (
          <EmptyState icon={Receipt} title="Sin resultados" description="Prueba con otros filtros o una búsqueda distinta." />
        ) : (
          <EmptyState
            icon={Receipt}
            title="Todavía no tienes facturas"
            description="Crea una factura: se guarda como borrador hasta que la emitas."
            action={
              <Link href="/facturas/nueva" className="text-sm font-medium text-zinc-900 underline-offset-4 hover:underline">
                Nueva factura
              </Link>
            }
          />
        )
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-sm">
              <thead className="bg-zinc-50 text-left text-xs font-medium text-zinc-500">
                <tr>
                  <th scope="col" className="px-4 py-3">Número</th>
                  <th scope="col" className="px-4 py-3">Fecha</th>
                  <th scope="col" className="px-4 py-3">Cliente</th>
                  <th scope="col" className="px-4 py-3 text-right">Base</th>
                  <th scope="col" className="px-4 py-3 text-right">IVA</th>
                  <th scope="col" className="px-4 py-3 text-right">Total</th>
                  <th scope="col" className="px-4 py-3 text-right">Pendiente</th>
                  <th scope="col" className="px-4 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {items.map((invoice) => {
                  const pending = balances[invoice.id]
                  const customer = invoice.customer_name ?? invoice.customer?.legal_name ?? '—'
                  return (
                    <tr key={invoice.id} className="relative hover:bg-zinc-50">
                      <td className="px-4 py-3 font-medium text-zinc-900">
                        <Link href={`/facturas/${invoice.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
                          {invoice.full_number ?? 'Borrador'}
                        </Link>
                        {invoice.legacy_table ? <span className="ml-2 align-middle"><LegacyBadge /></span> : null}
                      </td>
                      <td className="px-4 py-3 text-zinc-600">{invoice.issue_date ? formatDateOnly(invoice.issue_date) : '—'}</td>
                      <td className="px-4 py-3 text-zinc-600">{customer}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">{formatCurrency(Number(invoice.tax_base))}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">{formatCurrency(Number(invoice.vat_total))}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-zinc-900">{formatCurrency(Number(invoice.total))}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-700">
                        {invoice.status === 'draft' || pending === undefined ? '—' : formatCurrency(pending)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={invoice.status} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot className="border-t-2 border-zinc-200 bg-zinc-50 text-sm font-medium text-zinc-900">
                <tr>
                  <td colSpan={3} className="px-4 py-3 text-zinc-600">Totales del listado ({sums.count})</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(sums.taxBase)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(sums.vatTotal)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(sums.total)}</td>
                  <td />
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          <Pagination page={filters.page} pageSize={PAGE_SIZE} total={total} hrefFor={(page) => listHref(filters, { page })} />
        </Card>
      )}
    </div>
  )
}
