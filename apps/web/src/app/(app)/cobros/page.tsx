import { Suspense } from 'react'
import { DateField } from '@/components/ui/date-field'
import { SelectField } from '@/components/ui/field'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Plus, Wallet } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/empty-state'
import { Pagination } from '@/components/pagination'
import { Amount, DataTable } from '@/components/data-table'
import { SearchInput } from '@/components/search-input'
import { PaymentBadge } from '@/features/payments/components/payment-badge'
import { PAYMENT_METHODS, methodLabel, receiptStatusBadge } from '@/features/payments/status'
import { PAYMENTS_PAGE_SIZE, listReceipts, type ReceiptFilters } from '@/features/payments/queries'
import { customerLabel } from '@/features/documents/simplified'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly } from '@/lib/dates'
import { parseDateParam, parsePage, sanitizeSearch } from '@/features/documents/queries'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Cobros · Alpha3Invoice' }

type SearchParams = Promise<{ q?: string; desde?: string; hasta?: string; metodo?: string; estado?: string; page?: string; cliente?: string }>

export default function CobrosPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <Cobros searchParams={searchParams} />
    </Suspense>
  )
}

const ESTADOS = [
  { value: 'todos', label: 'Todos' },
  { value: 'active', label: 'Activos' },
  { value: 'cancelled', label: 'Anulados' },
] as const

// Enlace del listado conservando filtros.
function hrefWith(current: Record<string, string | undefined>, overrides: Record<string, string | undefined>) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries({ ...current, ...overrides })) {
    if (value && value !== 'todos' && value !== '1') params.set(key, value)
  }
  const query = params.toString()
  return query ? `/cobros?${query}` : '/cobros'
}

async function Cobros({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const raw = await searchParams
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const filters: ReceiptFilters = {
    q: sanitizeSearch(raw.q),
    desde: parseDateParam(raw.desde),
    hasta: parseDateParam(raw.hasta),
    cliente: /^[0-9a-f-]{36}$/i.test(raw.cliente ?? '') ? (raw.cliente ?? '') : '',
    metodo: PAYMENT_METHODS.some((m) => m.value === raw.metodo) ? (raw.metodo ?? '') : '',
    estado: ESTADOS.some((e) => e.value === raw.estado) ? (raw.estado ?? 'todos') : 'todos',
    page: parsePage(raw.page),
  }
  const { rows, total, totals } = await listReceipts(tenantId, filters)
  const totalPages = Math.max(1, Math.ceil(total / PAYMENTS_PAGE_SIZE))
  if (filters.page > totalPages) redirect(hrefWith(raw, { page: String(totalPages) }))

  const current = { q: raw.q, desde: raw.desde, hasta: raw.hasta, metodo: raw.metodo, estado: raw.estado, cliente: filters.cliente || undefined }
  return (
    <div className="space-y-6">
      <PageHeader
        title="Cobros"
        description={total === 1 ? '1 cobro' : `${total} cobros`}
        actions={
          <Button asChild>
            <Link href="/cobros/nuevo">
              <Plus data-icon="inline-start" aria-hidden />
              Registrar cobro
            </Link>
          </Button>
        }
      />

      <nav aria-label="Estado de los cobros" className="flex flex-wrap gap-1 border-b border-border">
        {ESTADOS.map((item) => {
          const selected = item.value === filters.estado
          return (
            <Link
              key={item.value}
              href={hrefWith(current, { estado: item.value, page: undefined })}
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

      <form method="get" action="/cobros" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto]">
        <SearchInput initialQuery={filters.q} placeholder="Buscar por número o referencia" label="Buscar cobros" />
        <DateField id="cobros-desde" name="desde" label="Desde" defaultValue={filters.desde} />
        <DateField id="cobros-hasta" name="hasta" label="Hasta" defaultValue={filters.hasta} />
        <SelectField
          id="cobros-metodo"
          name="metodo"
          label="Medio de pago"
          defaultValue={filters.metodo}
          options={[{ value: '', label: 'Todos los medios' }, ...PAYMENT_METHODS.map((m) => ({ value: m.value, label: m.label }))]}
        />
        <div className="flex gap-2">
          {filters.estado !== 'todos' ? <input type="hidden" name="estado" value={filters.estado} /> : null}
          {filters.cliente ? <input type="hidden" name="cliente" value={filters.cliente} /> : null}
          <button type="submit" className="rounded-lg border border-input bg-background px-3.5 py-2 text-sm font-medium text-foreground hover:bg-muted">
            Aplicar
          </button>
        </div>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title={filters.q || filters.desde || filters.hasta || filters.metodo ? 'Sin resultados' : 'Todavía no hay cobros'}
          description="Registra un cobro para repartirlo entre las facturas pendientes del cliente."
          action={
            <Link href="/cobros/nuevo" className="text-sm font-medium text-foreground underline-offset-4 hover:underline">
              Registrar cobro
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          <DataTable
            caption="Listado de cobros"
            columns={[
              { key: 'date', header: 'Fecha' },
              { key: 'customer', header: 'Cliente' },
              { key: 'method', header: 'Medio', hideOnMobile: true },
              { key: 'amount', header: 'Importe', align: 'right' },
              { key: 'applied', header: 'Aplicado', align: 'right', hideOnMobile: true },
              { key: 'unapplied', header: 'Saldo a favor', align: 'right', hideOnMobile: true },
              { key: 'status', header: 'Estado' },
            ]}
            rows={rows.map((row) => ({
              id: row.id,
              href: `/cobros/${row.id}`,
              primary: row.fullNumber ?? 'Sin número',
              cells: {
                date: row.paymentDate ? formatDateOnly(row.paymentDate) : '—',
                customer: customerLabel(row.customerName),
                method: methodLabel(row.method),
                amount: <Amount value={row.amount} />,
                applied: <Amount value={row.applied} />,
                unapplied: <Amount value={row.unapplied} />,
                status: <PaymentBadge info={receiptStatusBadge(row.status)} />,
              },
              mobile: {
                subtitle: customerLabel(row.customerName),
                meta: row.paymentDate ? formatDateOnly(row.paymentDate) : '—',
                amount: <Amount value={row.amount} />,
                status: <PaymentBadge info={receiptStatusBadge(row.status)} />,
              },
            }))}
            summary={
              <p className="text-sm text-muted-foreground">
                Totales del listado: importe <span className="num font-medium text-foreground">{formatCurrency(totals.amount)}</span> · aplicado{' '}
                <span className="num font-medium text-foreground">{formatCurrency(totals.applied)}</span> · saldo a favor{' '}
                <span className="num font-medium text-foreground">{formatCurrency(totals.unapplied)}</span>
              </p>
            }
            empty={null}
          />
          <Card className="overflow-hidden p-0">
            <Pagination page={filters.page} pageSize={PAYMENTS_PAGE_SIZE} total={total} hrefFor={(page) => hrefWith(current, { page: String(page) })} />
          </Card>
        </div>
      )}
    </div>
  )
}
