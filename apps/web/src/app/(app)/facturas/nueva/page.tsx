import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ChevronLeft } from 'lucide-react'
import { InvoiceEditor, type EditorHeader } from '@/features/documents/components/invoice-editor'
import { getTenantBilling, listTaxRates } from '@/features/documents/queries'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Nueva factura · Alpha3Invoice' }

export default function NuevaFacturaPage() {
  return (
    <Suspense fallback={null}>
      <NuevaFactura />
    </Suspense>
  )
}

async function NuevaFactura() {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')

  const [billing, vatRates, surchargeRates] = await Promise.all([
    getTenantBilling(active.tenant.id),
    listTaxRates('vat'),
    listTaxRates('surcharge'),
  ])

  // Por defecto, la retención configurada sólo en profesionales.
  const irpf = billing.entityType === 'profesional' ? billing.defaultIrpfRate : 0
  const header: EditorHeader = {
    customer: null,
    invoice_type: 'F1',
    operation_date: '',
    due_date: '',
    discount_pct: '0',
    irpf_rate: String(irpf).replace('.', ','),
    notes: '',
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-2">
        <Link href="/facturas" className="inline-flex items-center gap-1 text-sm text-zinc-600 hover:text-zinc-900">
          <ChevronLeft className="size-4" aria-hidden />
          Facturas
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Nueva factura</h1>
        <p className="text-sm text-zinc-500">Se guarda como borrador. El número se asigna al emitirla.</p>
      </div>
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <InvoiceEditor
          documentId={null}
          header={header}
          lines={[]}
          vatRates={vatRates.map((rate) => ({ id: rate.id, label: rate.label, rate: Number(rate.rate) }))}
          surchargeRates={surchargeRates.map((rate) => ({ id: rate.id, label: rate.label, rate: Number(rate.rate) }))}
          serverTotals={null}
          initialSurcharge={false}
          defaultVatRate={billing.defaultVatRate}
        />
      </div>
    </div>
  )
}
