import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Plus, Receipt } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { customerLabel } from '@/features/documents/simplified'
import { DateField } from '@/components/ui/date-field'
import { CustomerFilter } from '@/features/documents/components/customer-filter'
import { loadCustomerHit } from '@/features/documents/queries'
import { SelectField } from '@/components/ui/field'
import { documentHref } from '@/features/documents/kinds'
import { PageHeader } from '@/components/page-header'
import { PaymentBadge } from '@/features/payments/components/payment-badge'
import { paymentStatusBadge } from '@/features/payments/status'
import { Pagination } from '@/components/pagination'
import { Amount, DataTable } from '@/components/data-table'
import { SearchInput } from '@/components/search-input'
import { EmptyState } from '@/components/empty-state'
import { LegacyBadge, StatusBadge } from '@/features/documents/components/status-badge'
import {
  ESTADOS_FACTURA,
  PAGE_SIZE,
  listDocuments,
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
  vista?: string
  cobro?: string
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

// Estados de cobro del filtro (vacío = todos).
const COBROS = ['pending', 'partial', 'paid', 'overdue'] as const

// Vistas del listado: facturas (por defecto), rectificativas o ambas.
const VISTAS = [
  { value: 'facturas', label: 'Facturas', docTypes: ['invoice'] },
  { value: 'rectificativas', label: 'Rectificativas', docTypes: ['credit_note'] },
  { value: 'todas', label: 'Todas', docTypes: ['invoice', 'credit_note'] },
] as const

function vistaOf(raw: string | undefined): (typeof VISTAS)[number] {
  return VISTAS.find((v) => v.value === raw) ?? VISTAS[0]
}

// Construye una URL del listado conservando los filtros actuales.
function listHref(current: InvoiceFilters, overrides: { page?: number; estado?: EstadoFactura } = {}) {
  const params = new URLSearchParams()
  if (current.vista && current.vista !== 'facturas') params.set('vista', current.vista)
  if (current.cobro) params.set('cobro', current.cobro)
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

// Importes negativos (rectificativas) en rojo; el signo ya viene en el número formateado.

async function FacturasList({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const raw = await searchParams
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const vista = vistaOf(raw.vista)
  const filters: InvoiceFilters = {
    q: sanitizeSearch(raw.q),
    estado: parseEstadoFactura(raw.estado),
    desde: parseDateParam(raw.desde),
    hasta: parseDateParam(raw.hasta),
    cliente: parseUuidParam(raw.cliente),
    page: parsePage(raw.page),
    vista: vista.value,
    cobro: (COBROS as readonly string[]).includes(raw.cobro ?? '') ? (raw.cobro ?? '') : '',
  }

  const [{ items, total, balances, paymentStatuses }, sums, filterCustomer] = await Promise.all([
    listDocuments(tenantId, { docTypes: vista.docTypes, filters }),
    sumInvoices(tenantId, filters, vista.docTypes),
    filters.cliente ? loadCustomerHit(tenantId, filters.cliente) : Promise.resolve(null),
  ])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  if (filters.page > totalPages) redirect(listHref(filters, { page: totalPages }))

  const hasFilters = filters.q !== '' || filters.estado !== 'todas' || filters.desde !== '' || filters.hasta !== '' || filters.cliente !== ''

  return (
    <div className="space-y-6">
      <PageHeader
        title="Facturas"
        description={`${sums.count === 1 ? '1 factura' : `${sums.count} facturas`} en el listado`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/facturas/nueva?tipo=F2">Nueva factura simplificada</Link>
            </Button>
            <Button asChild>
              <Link href="/facturas/nueva">
                <Plus data-icon="inline-start" aria-hidden />
                Nueva factura
              </Link>
            </Button>
          </>
        }
      />

      <div className="space-y-3">
        <nav aria-label="Vista del listado" className="flex gap-1 border-b border-border">
          {VISTAS.map((item) => {
            const selected = item.value === vista.value
            return (
              <Link
                key={item.value}
                href={listHref({ ...filters, vista: item.value, page: 1 }, { page: 1 })}
                aria-current={selected ? 'page' : undefined}
                className={`-mb-px border-b-2 px-3.5 py-2 text-sm transition-colors ${
                  selected ? 'border-brand font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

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
                    selected ? 'bg-brand font-medium text-white' : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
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
          {filters.vista !== 'facturas' ? <input type="hidden" name="vista" value={filters.vista} /> : null}
          {filters.estado !== 'todas' ? <input type="hidden" name="estado" value={filters.estado} /> : null}
          <DateField id="facturas-desde" name="desde" label="Desde" defaultValue={filters.desde} />
          <DateField id="facturas-hasta" name="hasta" label="Hasta" defaultValue={filters.hasta} />
          <CustomerFilter initial={filterCustomer} />
          <SelectField
            id="facturas-cobro"
            name="cobro"
            label="Estado de cobro"
            defaultValue={filters.cobro}
            options={[
              { value: '', label: 'Todos los cobros' },
              { value: 'pending', label: 'Pendientes' },
              { value: 'partial', label: 'Parciales' },
              { value: 'paid', label: 'Cobradas' },
              { value: 'overdue', label: 'Vencidas' },
            ]}
          />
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
        <div className="space-y-3">
          <DataTable
            caption="Listado de facturas"
            columns={[
              { key: 'date', header: 'Fecha' },
              { key: 'customer', header: 'Cliente' },
              { key: 'base', header: 'Base', align: 'right', hideOnMobile: true },
              { key: 'vat', header: 'IVA', align: 'right', hideOnMobile: true },
              { key: 'total', header: 'Total', align: 'right' },
              { key: 'pending', header: 'Pendiente', align: 'right', hideOnMobile: true },
              { key: 'status', header: 'Estado' },
            ]}
            rows={items.map((invoice) => {
              const pending = balances[invoice.id]
              const customerName = invoice.customer_name ?? invoice.customer?.legal_name ?? null
              const status = invoice.status === 'draft' ? <StatusBadge status={invoice.status} /> : <PaymentBadge info={paymentStatusBadge(paymentStatuses[invoice.id])} />
              return {
                id: invoice.id,
                href: documentHref('invoice', invoice.id),
                primary: (
                  <>
                    {invoice.full_number ?? 'Borrador'}
                    {invoice.legacy_table ? <span className="ml-2 align-middle"><LegacyBadge /></span> : null}
                    {invoice.doc_type === 'credit_note' ? (
                      <Badge variant="outline" className="ml-2 align-middle font-medium">Rectificativa</Badge>
                    ) : null}
                    {invoice.invoice_type === 'F2' ? (
                      <Badge variant="outline" className="ml-2 align-middle font-medium">Simplificada</Badge>
                    ) : null}
                  </>
                ),
                cells: {
                  date: invoice.issue_date ? formatDateOnly(invoice.issue_date) : '—',
                  customer: <span className={customerName ? 'block max-w-56 truncate' : 'block max-w-56 truncate italic'}>{customerLabel(customerName)}</span>,
                  base: <Amount value={Number(invoice.tax_base)} />,
                  vat: <Amount value={Number(invoice.vat_total)} />,
                  total: <Amount value={Number(invoice.total)} />,
                  pending: invoice.status === 'draft' || pending === undefined ? '—' : <Amount value={pending} />,
                  status,
                },
                mobile: {
                  subtitle: customerLabel(customerName),
                  meta: invoice.issue_date ? formatDateOnly(invoice.issue_date) : '—',
                  amount: <Amount value={Number(invoice.total)} />,
                  status,
                },
              }
            })}
            summary={
              <p className="text-sm text-muted-foreground">
                Totales del listado ({sums.count}): base <span className="num font-medium text-foreground">{formatCurrency(sums.taxBase)}</span> · IVA{' '}
                <span className="num font-medium text-foreground">{formatCurrency(sums.vatTotal)}</span> · total{' '}
                <span className="num font-medium text-foreground">{formatCurrency(sums.total)}</span>
              </p>
            }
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
