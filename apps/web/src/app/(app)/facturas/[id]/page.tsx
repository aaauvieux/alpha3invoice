import { Suspense } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ChevronLeft } from 'lucide-react'
import * as z from 'zod'
import { Alert } from '@/components/ui/alert'
import { InvoiceEditor } from '@/features/documents/components/invoice-editor'
import { InvoiceReadonly, type ReadonlyDocument } from '@/features/documents/components/invoice-readonly'
import { loadDraftEditor } from '@/features/documents/editor-data'
import {
  getInvoice,
  getInvoiceBalance,
  getInvoiceBreakdown,
  getInvoiceLines,
  getTenantBilling,
  listTaxRates,
} from '@/features/documents/queries'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Factura · Alpha3Invoice' }

type Params = Promise<{ id: string }>
type SearchParams = Promise<{ emitida?: string; duplicada?: string; guardado?: string; pdf?: string }>

export default function FacturaPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <FacturaDetail params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function FacturaDetail({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await connection()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()

  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const doc = await getInvoice(tenantId, id)
  if (!doc) notFound()

  const flags = await searchParams

  // Borrador propio: se edita.
  if (doc.status === 'draft' && doc.legacy_table === null) {
    const [editor, billing, vatRates, surchargeRates] = await Promise.all([
      loadDraftEditor(tenantId, doc),
      getTenantBilling(tenantId),
      listTaxRates('vat'),
      listTaxRates('surcharge'),
    ])

    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="space-y-2">
          <Link href="/facturas" className="inline-flex items-center gap-1 text-sm text-zinc-600 hover:text-zinc-900">
            <ChevronLeft className="size-4" aria-hidden />
            Facturas
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Borrador</h1>
            <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">Borrador</span>
            <a
              href={`/facturas/${doc.id}/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-zinc-700 underline-offset-4 hover:text-zinc-900 hover:underline"
            >
              Vista previa PDF
            </a>
          </div>
          <p className="text-sm text-zinc-500">
            {billing.entityType === 'profesional' ? 'Profesional' : 'Empresa'} · Sin número hasta emitir.
          </p>
        </div>
        {flags.duplicada === '1' ? <Alert tone="success">Copia creada como borrador.</Alert> : null}
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
          <InvoiceEditor
            documentId={doc.id}
            header={editor.header}
            lines={editor.lines}
            vatRates={vatRates.map((rate) => ({ id: rate.id, label: rate.label, rate: Number(rate.rate) }))}
            surchargeRates={surchargeRates.map((rate) => ({ id: rate.id, label: rate.label, rate: Number(rate.rate) }))}
            serverTotals={editor.serverTotals}
            initialSurcharge={editor.initialSurcharge}
            defaultVatRate={billing.defaultVatRate}
          />
        </div>
      </div>
    )
  }

  // Emitida o histórica: sólo lectura.
  const [lines, breakdown, balance] = await Promise.all([
    getInvoiceLines(doc.id),
    getInvoiceBreakdown(doc.id),
    getInvoiceBalance(doc.id),
  ])

  const readonlyDoc: ReadonlyDocument = {
    id: doc.id,
    status: doc.status,
    full_number: doc.full_number,
    invoice_type: doc.invoice_type,
    issue_date: doc.issue_date,
    operation_date: doc.operation_date,
    due_date: doc.due_date,
    customer_name: doc.customer_name,
    customer_email: doc.customer_email,
    customer_nif: doc.customer_nif,
    customer_address: doc.customer_address,
    customer_postal_code: doc.customer_postal_code,
    customer_city: doc.customer_city,
    customer_province: doc.customer_province,
    customer_country: doc.customer_country,
    discount_pct: Number(doc.discount_pct),
    irpf_rate: Number(doc.irpf_rate),
    notes: doc.notes,
    tax_base: Number(doc.tax_base),
    vat_total: Number(doc.vat_total),
    surcharge_total: Number(doc.surcharge_total),
    irpf_amount: Number(doc.irpf_amount),
    total: Number(doc.total),
    pdf_path: doc.pdf_path,
    legacy_table: doc.legacy_table,
  }

  const flash =
    flags.emitida === '1'
      ? { tone: 'success' as const, text: 'Factura emitida correctamente.' }
      : null

  return (
    <InvoiceReadonly
      doc={readonlyDoc}
      lines={lines.map((line) => ({
        id: line.id,
        position: line.position,
        description: line.description,
        quantity: Number(line.quantity),
        unit_price: Number(line.unit_price),
        discount_pct: Number(line.discount_pct),
        vat_rate: Number(line.vat_rate),
        surcharge_rate: Number(line.surcharge_rate),
        line_base: line.line_base === null ? null : Number(line.line_base),
      }))}
      breakdown={breakdown.map((row) => ({
        vat_rate: Number(row.vat_rate),
        surcharge_rate: Number(row.surcharge_rate),
        base: Number(row.base),
        vat_amount: Number(row.vat_amount),
        surcharge_amount: Number(row.surcharge_amount),
      }))}
      balance={balance}
      flash={flash}
      pdfWarning={flags.pdf === 'error'}
      companyName={active.tenant.legal_name}
    />
  )
}
