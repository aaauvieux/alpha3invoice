import Link from 'next/link'
import { Banknote, Plus } from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { Pagination } from '@/components/pagination'
import { SummaryGrid } from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/lib/format'
import { listSupplierPayments, sumActiveSupplierPayments } from '../queries'
import { SUPPLIER_PAYMENT_PAGE_SIZE, parseSupplierPaymentFilters } from '../search'
import { PaymentsTable } from './payments-table'

// Pestaña "Pagos" de la ficha de proveedor: sus pagos, con totales de los activos. Reutiliza el listado de /pagos.
export async function SupplierPaymentsSection({ tenantId, supplierId, page }: { tenantId: string; supplierId: string; page: number }) {
  const filters = parseSupplierPaymentFilters({ proveedor: supplierId, page: String(page) })
  const [{ items, total }, sums] = await Promise.all([listSupplierPayments(tenantId, filters), sumActiveSupplierPayments(tenantId, filters)])
  const newPaymentHref = `/pagos/nuevo?proveedor=${supplierId}`

  if (items.length === 0 && total === 0) {
    return (
      <EmptyState
        icon={Banknote}
        title="Todavía no has pagado a este proveedor"
        description="Registra un pago y se repartirá entre sus facturas pendientes, la más antigua primero."
        action={
          <Link href={newPaymentHref} className="text-sm font-medium text-foreground underline-offset-4 hover:underline">
            Registrar pago
          </Link>
        }
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{total === 1 ? '1 pago registrado' : `${total} pagos registrados`} a este proveedor</p>
        <Button asChild>
          <Link href={newPaymentHref}>
            <Plus data-icon="inline-start" aria-hidden />
            Registrar pago
          </Link>
        </Button>
      </div>

      <PaymentsTable items={items} showSupplier={false} />

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <Pagination page={filters.page} pageSize={SUPPLIER_PAYMENT_PAGE_SIZE} total={total} hrefFor={(p) => `/proveedores/${supplierId}?tab=pagos&page=${p}`} />
      </div>

      <SummaryGrid
        items={[
          { label: 'Pagos activos', value: String(sums.count) },
          { label: 'Total pagado (activos)', value: formatCurrency(sums.total) },
        ]}
      />
    </div>
  )
}
