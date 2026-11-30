import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Plus, Wallet } from 'lucide-react'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/empty-state'
import { Pagination } from '@/components/pagination'
import { SearchInput } from '@/components/search-input'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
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
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Desde
          <input type="date" name="desde" defaultValue={filters.desde} className="rounded-lg border border-input bg-background px-2.5 py-2 text-sm text-foreground" />
        </label>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Hasta
          <input type="date" name="hasta" defaultValue={filters.hasta} className="rounded-lg border border-input bg-background px-2.5 py-2 text-sm text-foreground" />
        </label>
        <select name="metodo" defaultValue={filters.metodo} aria-label="Medio de pago" className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground">
          <option value="">Todos los medios</option>
          {PAYMENT_METHODS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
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
        <Card className="gap-0 overflow-hidden p-0">
          <div className="max-h-[70vh] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col">Número</TableHead>
                  <TableHead scope="col">Fecha</TableHead>
                  <TableHead scope="col">Cliente</TableHead>
                  <TableHead scope="col">Medio</TableHead>
                  <TableHead scope="col" className="text-right">Importe</TableHead>
                  <TableHead scope="col" className="text-right">Aplicado</TableHead>
                  <TableHead scope="col" className="text-right">Saldo a favor</TableHead>
                  <TableHead scope="col">Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id} className="relative">
                    <TableCell className="num font-medium text-foreground">
                      <Link href={`/cobros/${row.id}`} className="after:absolute after:inset-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                        {row.fullNumber ?? 'Sin número'}
                      </Link>
                    </TableCell>
                    <TableCell className="num text-muted-foreground">{row.paymentDate ? formatDateOnly(row.paymentDate) : '—'}</TableCell>
                    <TableCell className={row.customerName ? 'max-w-56 truncate' : 'max-w-56 truncate italic text-muted-foreground'}>
                      {customerLabel(row.customerName)}
                    </TableCell>
                    <TableCell>{methodLabel(row.method)}</TableCell>
                    <TableCell className="num text-right font-medium">{formatCurrency(row.amount)}</TableCell>
                    <TableCell className="num text-right">{formatCurrency(row.applied)}</TableCell>
                    <TableCell className="num text-right">{formatCurrency(row.unapplied)}</TableCell>
                    <TableCell>
                      <PaymentBadge info={receiptStatusBadge(row.status)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4} className="font-medium text-muted-foreground">Totales del listado</TableCell>
                  <TableCell className="num text-right font-medium">{formatCurrency(totals.amount)}</TableCell>
                  <TableCell className="num text-right font-medium">{formatCurrency(totals.applied)}</TableCell>
                  <TableCell className="num text-right font-medium">{formatCurrency(totals.unapplied)}</TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            </Table>
          </div>
          <Pagination page={filters.page} pageSize={PAYMENTS_PAGE_SIZE} total={total} hrefFor={(page) => hrefWith(current, { page: String(page) })} />
        </Card>
      )}
    </div>
  )
}
