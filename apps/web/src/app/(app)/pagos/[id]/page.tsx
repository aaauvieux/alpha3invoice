import { Suspense } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import * as z from 'zod'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { PageHeader } from '@/components/page-header'
import { Card } from '@/components/ui/card'
import { Amount, DataTable, SummaryGrid } from '@/components/data-table'
import { Alert } from '@/components/ui/alert'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly } from '@/lib/dates'
import { getActiveTenant } from '@/lib/tenant'
import { CancelPaymentDialog } from '@/features/supplier-payments/components/cancel-payment-dialog'
import { getSupplierPayment } from '@/features/supplier-payments/queries'
import { PAYMENT_METHODS } from '@/features/payments/status'
import { sumMoney } from '@/features/reports/money'

export const metadata = { title: 'Pago a proveedor · Alpha3Invoice' }

type Params = Promise<{ id: string }>

export default function PagoPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={null}>
      <PagoFicha params={params} />
    </Suspense>
  )
}

async function PagoFicha({ params }: { params: Params }) {
  await connection()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const active = await getActiveTenant()
  if (!active) redirect('/')

  const detail = await getSupplierPayment(active.tenant.id, id)
  if (!detail) notFound()
  const { payment, allocations, supplierName } = detail
  const amount = Number(payment.amount)
  const applied = sumMoney(allocations.map((a) => a.amount))
  const unallocated = Math.max(0, Math.round((amount - applied) * 100) / 100)
  const cancelled = payment.status === 'cancelled'
  const method = PAYMENT_METHODS.find((m) => m.value === payment.method)?.label ?? payment.method
  const label = payment.full_number ?? ''

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ label: 'Compras' }, { label: 'Pagos', href: '/pagos' }, { label: payment.full_number ?? 'Pago' }]} />
        <PageHeader
          title={payment.full_number ?? 'Pago sin número'}
          description={
            <span className="flex flex-wrap items-center gap-2">
              <span>{supplierName ?? 'Proveedor'}</span>
              <span>· {formatDateOnly(payment.payment_date, 'short')}</span>
              <span>· {method}</span>
              {cancelled ? <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">Anulado</span> : null}
            </span>
          }
          actions={cancelled ? null : <CancelPaymentDialog paymentId={payment.id} label={label} />}
        />
      </div>

      {cancelled ? (
        <Alert tone="info">
          Pago anulado el {payment.cancelled_at ? formatDateOnly(payment.cancelled_at.slice(0, 10), 'short') : '—'}. Motivo: {payment.cancel_reason ?? 'sin motivo'}.
        </Alert>
      ) : null}

      <SummaryGrid
        items={[
          { label: 'Importe pagado', value: formatCurrency(amount) },
          { label: 'Aplicado a facturas', value: formatCurrency(applied) },
          { label: 'A cuenta', value: formatCurrency(unallocated) },
        ]}
      />

      <section aria-label="Facturas a las que se aplicó el pago" className="space-y-3">
        <h2 className="text-base font-semibold text-foreground">Facturas</h2>
        {allocations.length === 0 ? (
          <Card className="p-6 text-sm text-muted-foreground">Este pago no está aplicado a ninguna factura: queda a cuenta del proveedor.</Card>
        ) : (
          <DataTable
            caption="Facturas del pago"
            columns={[
              { key: 'invoice', header: 'Factura' },
              { key: 'date', header: 'Fecha emisión' },
              { key: 'total', header: 'Total factura', align: 'right', hideOnMobile: true },
              { key: 'applied', header: 'Aplicado', align: 'right' },
            ]}
            rows={allocations.map((a) => ({
              id: a.expenseId,
              href: `/gastos/${a.expenseId}`,
              primary: a.invoiceNumber ?? 'Sin número',
              cells: {
                date: a.issueDate ? formatDateOnly(a.issueDate, 'short') : '—',
                total: <Amount value={a.total} />,
                applied: <Amount value={a.amount} />,
              },
              mobile: { meta: a.issueDate ? formatDateOnly(a.issueDate, 'short') : undefined, amount: <Amount value={a.amount} /> },
            }))}
            empty={null}
          />
        )}
        <p className="text-sm text-muted-foreground">
          Para registrar otro pago a este proveedor, <Link href={`/pagos/nuevo?proveedor=${payment.supplier_id}`} className="font-medium text-foreground underline-offset-4 hover:underline">ve al formulario de pago</Link>.
        </p>
      </section>
    </div>
  )
}
