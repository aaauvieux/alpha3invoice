import Link from 'next/link'
import { Download, FileText } from 'lucide-react'
import { Amount, DataTable, SummaryGrid } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Button } from '@/components/ui/button'
import { DateField } from '@/components/ui/date-field'
import { Card } from '@/components/ui/card'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly, isValidDateOnly } from '@/lib/dates'
import { supplierStatementRows } from '../queries'
import { supplierStatementSummary, toSupplierStatementLines, type SupplierStatementLine } from '../statement'

// Estado de cuenta del proveedor entre dos fechas, con saldo acumulado. Por defecto, el año en curso.
export async function SupplierStatementSection({
  tenantId,
  supplierId,
  from,
  to,
  basePath,
}: {
  tenantId: string
  supplierId: string
  from: string
  to: string
  basePath: string
}) {
  const valid = isValidDateOnly(from) && isValidDateOnly(to) && from <= to
  const lines: SupplierStatementLine[] = valid ? toSupplierStatementLines(await supplierStatementRows(tenantId, supplierId, from, to)) : []
  const summary = supplierStatementSummary(lines)
  const csvHref = `${basePath}/estado/csv?desde=${from}&hasta=${to}`

  return (
    <div className="space-y-4">
      <form method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <input type="hidden" name="tab" value="cuenta" />
        <DateField id="desde" name="desde" label="Desde" defaultValue={from} />
        <DateField id="hasta" name="hasta" label="Hasta" defaultValue={to} />
        <Button type="submit" variant="outline">
          Ver periodo
        </Button>
        <Button variant="ghost" asChild>
          <Link href={csvHref}>
            <Download data-icon="inline-start" aria-hidden />
            Exportar CSV
          </Link>
        </Button>
      </form>

      {!valid ? (
        <Card className="p-6 text-sm text-muted-foreground">Revisa las fechas: la fecha de inicio debe ser anterior o igual a la de fin.</Card>
      ) : lines.length === 0 ? (
        <EmptyState icon={FileText} title="Sin movimientos en este periodo" description="No hay facturas ni pagos entre estas fechas." />
      ) : (
        <>
          <SummaryGrid
            items={[
              { label: 'Saldo inicial', value: formatCurrency(summary.opening) },
              { label: 'Facturado', value: formatCurrency(summary.invoiced) },
              { label: 'Pagado', value: formatCurrency(summary.paid) },
              { label: 'Saldo final', value: formatCurrency(summary.closing) },
            ]}
          />
          <DataTable
            caption="Movimientos del proveedor"
            columns={[
              { key: 'date', header: 'Fecha' },
              { key: 'doc', header: 'Documento', hideOnMobile: true },
              { key: 'invoice', header: 'Factura', align: 'right', hideOnMobile: true },
              { key: 'payment', header: 'Pago', align: 'right', hideOnMobile: true },
              { key: 'balance', header: 'Saldo', align: 'right' },
            ]}
            rows={lines.map((line, index) => ({
              id: `${index}-${line.expenseId ?? line.paymentId ?? 'saldo'}`,
              href: line.expenseId ? `/gastos/${line.expenseId}` : line.paymentId ? `/pagos/${line.paymentId}` : undefined,
              primary: line.kind === 'opening' ? 'Saldo anterior' : (line.description || '—'),
              cells: {
                date: line.date ? formatDateOnly(line.date, 'short') : '—',
                doc: line.number ?? '—',
                invoice: line.kind === 'invoice' ? <Amount value={line.invoice} /> : '—',
                payment: line.kind === 'payment' ? <Amount value={line.payment} /> : '—',
                balance: <Amount value={line.balance} />,
              },
              mobile: {
                subtitle: line.number ?? undefined,
                meta: line.date ? formatDateOnly(line.date, 'short') : undefined,
                amount: <Amount value={line.balance} />,
              },
            }))}
            empty={null}
          />
        </>
      )}
    </div>
  )
}
