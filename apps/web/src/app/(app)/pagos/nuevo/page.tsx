import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import * as z from 'zod'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { PageHeader } from '@/components/page-header'
import { listSupplierOptions } from '@/features/expenses/queries'
import { SupplierPaymentForm } from '@/features/supplier-payments/components/supplier-payment-form'
import { openExpensesOfSupplier } from '@/features/supplier-payments/queries'
import { getActiveTenant } from '@/lib/tenant'
import { todayInMadrid } from '@/lib/dates'

export const metadata = { title: 'Registrar pago · Alpha3Invoice' }

type SearchParams = Promise<{ proveedor?: string; gasto?: string }>

export default function NuevoPagoPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ label: 'Compras' }, { label: 'Pagos', href: '/pagos' }, { label: 'Registrar pago' }]} />
        <PageHeader title="Registrar pago a proveedor" description="El importe se reparte entre las facturas pendientes del proveedor, la más antigua primero." />
      </div>
      <Suspense fallback={null}>
        <NuevoPago searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

const UUID = z.uuid()

async function NuevoPago({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const raw = await searchParams
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const suppliers = await listSupplierOptions(tenantId)
  const requested = UUID.safeParse(raw.proveedor)
  const supplierId = requested.success && suppliers.some((s) => s.id === requested.data) ? requested.data : ''
  const open = supplierId ? await openExpensesOfSupplier(tenantId, supplierId) : []

  const focusRequest = UUID.safeParse(raw.gasto)
  const focus = focusRequest.success ? open.find((e) => e.id === focusRequest.data) : undefined

  return (
    <SupplierPaymentForm
      suppliers={suppliers.map((s) => ({ id: s.id, label: `${s.legal_name}${s.nif ? ` · ${s.nif}` : ''}${s.active ? '' : ' (inactivo)'}` }))}
      today={todayInMadrid()}
      initialSupplierId={supplierId}
      initialAmount={focus ? String(focus.pending).replace('.', ',') : ''}
      initialOpen={open.map((e) => ({ id: e.id, invoiceNumber: e.invoiceNumber, issueDate: e.issueDate, dueDate: e.dueDate, total: e.total, pending: e.pending }))}
      focusExpenseId={focus?.id ?? null}
    />
  )
}
