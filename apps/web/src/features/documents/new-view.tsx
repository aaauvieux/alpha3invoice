import 'server-only'
import { PageHeader } from '@/components/page-header'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { redirect } from 'next/navigation'
import { getActiveTenant } from '@/lib/tenant'
import { todayInMadrid } from '@/lib/dates'
import { InvoiceEditor, type EditorHeader } from './components/invoice-editor'
import { KIND_PLURAL, documentHref, type DocKind } from './kinds'
import { defaultValidUntil } from './validity'
import { getTenantBilling, listTaxRates } from './queries'

// Editor de un documento nuevo (borrador sin número). Factura F1/F2 según "tipo"; presupuesto con validez de 30 días.
export async function NewDocumentView({ kind, invoiceType }: { kind: DocKind; invoiceType?: 'F1' | 'F2' }) {
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const [billing, vatRates, surchargeRates] = await Promise.all([
    getTenantBilling(tenantId),
    listTaxRates('vat'),
    listTaxRates('surcharge'),
  ])

  // Por defecto, la retención configurada sólo en profesionales.
  const irpf = billing.entityType === 'profesional' ? billing.defaultIrpfRate : 0
  const today = todayInMadrid()
  const header: EditorHeader = {
    customer: null,
    invoice_type: kind === 'invoice' ? (invoiceType ?? 'F1') : '',
    operation_date: '',
    due_date: kind === 'quote' ? (defaultValidUntil(today) ?? '') : '',
    discount_pct: '0',
    irpf_rate: String(irpf).replace('.', ','),
    notes: '',
    reason: '',
  }

  const listPath = documentHref(kind)
  const title =
    kind === 'invoice' && invoiceType === 'F2'
      ? 'Nueva factura simplificada'
      : { invoice: 'Nueva factura', credit_note: 'Nueva rectificativa', quote: 'Nuevo presupuesto', delivery_note: 'Nuevo albarán' }[kind]
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-2">
        <Breadcrumbs items={[{ label: KIND_PLURAL[kind], href: listPath }, { label: title }]} />
        <PageHeader
          title={title}
          description={`Se guarda como borrador. El número se asigna al emitirlo.${kind === 'quote' ? ' La validez se puede cambiar antes de emitir.' : ''}`}
        />
      </div>
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <InvoiceEditor
          kind={kind}
          rectified={null}
          documentId={null}
          header={header}
          lines={[]}
          vatRates={vatRates.map((rate) => ({ id: rate.id, label: rate.label, rate: Number(rate.rate) }))}
          surchargeRates={surchargeRates.map((rate) => ({ id: rate.id, label: rate.label, rate: Number(rate.rate) }))}
          serverTotals={null}
          initialSurcharge={false}
          defaultVatRate={billing.defaultVatRate}
          simplifiedLimit={billing.simplifiedLimit}
          defaultPaymentTermsDays={billing.defaultPaymentTermsDays}
        />
      </div>
    </div>
  )
}
