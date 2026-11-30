import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Banknote, Plus } from 'lucide-react'
import { SummaryGrid } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { Pagination } from '@/components/pagination'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DateField } from '@/components/ui/date-field'
import { formatCurrency } from '@/lib/format'
import { getActiveTenant } from '@/lib/tenant'
import { listSupplierOptions } from '@/features/expenses/queries'
import { PAYMENT_METHODS } from '@/features/payments/status'
import { listSupplierPayments, sumActiveSupplierPayments } from '@/features/supplier-payments/queries'
import { PaymentsTable } from '@/features/supplier-payments/components/payments-table'
import { SUPPLIER_PAYMENT_PAGE_SIZE, SUPPLIER_PAYMENT_STATUSES, parseSupplierPaymentFilters, supplierPaymentListHref } from '@/features/supplier-payments/search'

export const metadata = { title: 'Pagos a proveedores · Alpha3Invoice' }

type SearchParams = Promise<Partial<Record<'desde' | 'hasta' | 'proveedor' | 'medio' | 'estado' | 'page', string>>>

export default function PagosPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <PagosList searchParams={searchParams} />
    </Suspense>
  )
}

const STATUS_LABEL: Record<(typeof SUPPLIER_PAYMENT_STATUSES)[number], string> = { todos: 'Todos', active: 'Activos', cancelled: 'Anulados' }

async function PagosList({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const raw = await searchParams
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const filters = parseSupplierPaymentFilters(raw)
  const [{ items, total }, sums, suppliers] = await Promise.all([
    listSupplierPayments(tenantId, filters),
    sumActiveSupplierPayments(tenantId, filters),
    listSupplierOptions(tenantId),
  ])
  const totalPages = Math.max(1, Math.ceil(total / SUPPLIER_PAYMENT_PAGE_SIZE))
  if (filters.page > totalPages) redirect(supplierPaymentListHref(filters, { page: totalPages }))

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ label: 'Compras' }, { label: 'Pagos' }]} />
        <PageHeader
          title="Pagos a proveedores"
          description={total === 1 ? '1 pago en el listado' : `${total} pagos en el listado`}
          actions={
            <Button asChild>
              <Link href="/pagos/nuevo">
                <Plus data-icon="inline-start" aria-hidden />
                Registrar pago
              </Link>
            </Button>
          }
        />
      </div>

      <Card className="p-4">
        <form method="get" className="grid gap-3 md:grid-cols-[repeat(2,minmax(0,1fr))_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
          <DateField id="desde" name="desde" label="Desde" defaultValue={filters.desde} />
          <DateField id="hasta" name="hasta" label="Hasta" defaultValue={filters.hasta} />
          <SelectNative id="proveedor" label="Proveedor" value={filters.supplierId} options={[{ value: '', label: 'Todos' }, ...suppliers.map((s) => ({ value: s.id, label: s.legal_name }))]} />
          <SelectNative id="medio" label="Medio" value={filters.method} options={[{ value: '', label: 'Todos' }, ...PAYMENT_METHODS.map((m) => ({ value: m.value, label: m.label }))]} />
          <SelectNative id="estado" label="Estado" value={filters.status} options={SUPPLIER_PAYMENT_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} />
          <Button type="submit" variant="outline">
            Aplicar
          </Button>
        </form>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          icon={Banknote}
          title="Todavía no hay pagos con estos filtros"
          description="Registra un pago a un proveedor y se repartirá entre sus facturas pendientes."
          action={
            <Link href="/pagos/nuevo" className="text-sm font-medium text-foreground underline-offset-4 hover:underline">
              Registrar pago
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          <PaymentsTable items={items} showSupplier />
          <Card className="overflow-hidden p-0">
            <Pagination page={filters.page} pageSize={SUPPLIER_PAYMENT_PAGE_SIZE} total={total} hrefFor={(page) => supplierPaymentListHref(filters, { page })} />
          </Card>
          <SummaryGrid items={[{ label: 'Pagos activos del filtro', value: String(sums.count) }, { label: 'Importe pagado', value: formatCurrency(sums.total) }]} />
        </div>
      )}
    </div>
  )
}

function SelectNative({ id, label, value, options }: { id: string; label: string; value: string; options: { value: string; label: string }[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select id={id} name={id} defaultValue={value} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

