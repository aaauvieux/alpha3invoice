import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ChevronLeft } from 'lucide-react'
import { RegisterPaymentForm } from '@/features/payments/components/register-payment-form'
import { getCustomerOpenInvoices, getInvoiceBalanceRow, type OpenInvoiceRow } from '@/features/payments/queries'
import { type CustomerHit } from '@/features/documents/actions'
import { createClient } from '@/lib/supabase/server'
import { todayInMadrid } from '@/lib/dates'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Registrar cobro · Alpha3Invoice' }

type SearchParams = Promise<{ factura?: string }>

export default function NuevoCobroPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <NuevoCobro searchParams={searchParams} />
    </Suspense>
  )
}

async function NuevoCobro({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id
  const { factura } = await searchParams

  let customer: CustomerHit | null = null
  let invoices: OpenInvoiceRow[] = []
  let singleWithoutCustomer = false
  let initialAmount: number | null = null
  let initialChecked: string | null = null

  // Cobro desde una factura: cliente y factura preseleccionados, importe = pendiente.
  if (factura) {
    const row = /^[0-9a-f-]{36}$/i.test(factura) ? await getInvoiceBalanceRow(tenantId, factura) : null
    if (!row || row.balance <= 0) redirect('/cobros')
    initialChecked = row.id
    initialAmount = row.balance
    if (row.customerId) {
      const supabase = await createClient()
      const { data } = await supabase
        .from('customers')
        .select('id, legal_name, nif, country_code')
        .eq('id', row.customerId)
        .eq('tenant_id', tenantId)
        .maybeSingle()
      customer = data ?? null
      invoices = await getCustomerOpenInvoices(tenantId, row.customerId)
    } else {
      // Factura simplificada sin cliente: sólo se puede cobrar esa factura.
      singleWithoutCustomer = true
      invoices = [row]
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-2">
        <Link href="/cobros" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" aria-hidden />
          Cobros
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Registrar cobro</h1>
        <p className="text-sm text-muted-foreground">Reparte el cobro entre las facturas pendientes. Lo que sobre queda como saldo a favor.</p>
      </div>
      <RegisterPaymentForm
        today={todayInMadrid()}
        initialCustomer={customer}
        initialInvoices={invoices}
        singleWithoutCustomer={singleWithoutCustomer}
        initialAmount={initialAmount}
        initialChecked={initialChecked}
      />
    </div>
  )
}
