import Link from 'next/link'
import { CreditCard, Upload } from 'lucide-react'
import { Amount, DataTable, SummaryGrid } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Button } from '@/components/ui/button'
import { PaymentBadge } from '@/features/payments/components/payment-badge'
import { paymentStatusBadge } from '@/features/payments/status'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly } from '@/lib/dates'
import { listSupplierExpenses } from '../supplier-expenses'
import { confirmedTotals, type SupplierExpenseRow } from '../supplier-summary'
import { ExpenseStatusBadge } from './expense-status'

// Pestaña "Gastos" de la ficha de proveedor: sus facturas recibidas, con totales de lo confirmado.
export async function SupplierExpensesSection({ tenantId, supplierId }: { tenantId: string; supplierId: string }) {
  const rows = await listSupplierExpenses(tenantId, supplierId)
  const totals = confirmedTotals(rows)

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {rows.length === 1 ? '1 gasto registrado' : `${rows.length} gastos registrados`} con este proveedor
        </p>
        <Button variant="outline" asChild>
          <Link href="/gastos/subir">
            <Upload data-icon="inline-start" aria-hidden />
            Subir factura
          </Link>
        </Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="Este proveedor todavía no tiene gastos"
          description="Sube su factura y la IA extraerá los datos para revisarlos."
          action={
            <Link href="/gastos/subir" className="text-sm font-medium text-foreground underline-offset-4 hover:underline">
              Subir factura
            </Link>
          }
        />
      ) : (
        <DataTable
          caption="Gastos de este proveedor"
          columns={[
            { key: 'invoice', header: 'Factura' },
            { key: 'date', header: 'Fecha' },
            { key: 'category', header: 'Categoría', hideOnMobile: true },
            { key: 'base', header: 'Base', align: 'right', hideOnMobile: true },
            { key: 'vat', header: 'IVA', align: 'right', hideOnMobile: true },
            { key: 'total', header: 'Total', align: 'right' },
            { key: 'status', header: 'Estado' },
            { key: 'payment', header: 'Cobro/pago', hideOnMobile: true },
          ]}
          rows={rows.map((row) => toTableRow(row))}
          empty={null}
          summary={
            totals.count > 0 ? (
              <SummaryGrid
                items={[
                  { label: 'Base confirmada', value: formatCurrency(totals.base) },
                  { label: 'IVA confirmado', value: formatCurrency(totals.vat) },
                  { label: 'Total confirmado', value: formatCurrency(totals.total) },
                ]}
              />
            ) : (
              <p className="text-sm text-muted-foreground">Todavía no hay gastos confirmados con este proveedor.</p>
            )
          }
        />
      )}
    </div>
  )
}

function toTableRow(row: SupplierExpenseRow) {
  const date = row.issueDate ? formatDateOnly(row.issueDate, 'short') : '—'
  const status = <ExpenseStatusBadge status={row.status} />
  const payment = row.paymentStatus === null ? <span className="text-muted-foreground">—</span> : <PaymentBadge info={paymentStatusBadge(row.paymentStatus)} />
  return {
    id: row.id,
    href: `/gastos/${row.id}`,
    primary: row.invoiceNumber ?? 'Sin número',
    cells: {
      date,
      category: row.categoryName ?? '—',
      base: <Amount value={row.base} />,
      vat: <Amount value={row.vat} />,
      total: <Amount value={row.total} />,
      status,
      payment,
    },
    mobile: { subtitle: row.categoryName ?? undefined, meta: date, amount: <Amount value={row.total} />, status },
  }
}
