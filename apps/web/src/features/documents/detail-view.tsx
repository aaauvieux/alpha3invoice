import 'server-only'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import * as z from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getActiveTenant } from '@/lib/tenant'
import { InvoiceEditor } from './components/invoice-editor'
import { DocumentReadonly, type LinkedDoc, type ReadonlyDocument } from './components/invoice-readonly'
import { loadDraftEditor, loadRectifiedInfo } from './editor-data'
import { getInvoicePayments } from '../payments/queries'
import { KIND_LABEL, KIND_PLURAL, documentHref, isDocKind, type DocKind } from './kinds'
import {
  getConversions,
  getDocumentAny,
  getDocumentBalance,
  getInvoiceBreakdown,
  getInvoiceLines,
  getRectifications,
  getTenantBilling,
  listTaxRates,
} from './queries'

// Detalle de un documento: borrador en el editor, emitido en solo lectura. Lo usan las rutas de
// facturas, rectificativas, presupuestos y albaranes. "allowed" limita los tipos que muestra cada ruta.
export async function DocumentDetailView({ id, allowed }: { id: string; allowed: readonly DocKind[] }) {
  if (!z.uuid().safeParse(id).success) notFound()

  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const doc = await getDocumentAny(tenantId, id)
  if (!doc) notFound()
  const kind: DocKind = doc.doc_type && isDocKind(doc.doc_type) ? doc.doc_type : 'invoice'
  if (!allowed.includes(kind)) notFound()

  const listPath = documentHref(kind)

  // Borrador propio: se edita.
  if (doc.status === 'draft' && doc.legacy_table === null) {
    const [editor, billing, vatRates, surchargeRates, rectified] = await Promise.all([
      loadDraftEditor(tenantId, { ...doc, doc_type: kind }),
      getTenantBilling(tenantId),
      listTaxRates('vat'),
      listTaxRates('surcharge'),
      loadRectifiedInfo(tenantId, doc.rectified_document_id),
    ])

    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="space-y-2">
          <Link href={listPath} className="inline-flex items-center gap-1 text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-300">
            <ChevronLeft className="size-4" aria-hidden />
            {KIND_PLURAL[kind]}
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Borrador de {KIND_LABEL[kind].toLowerCase()}</h1>
            <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-400/15 dark:text-slate-200">
              Borrador
            </span>
            <a
              href={documentHref(kind, doc.id, 'pdf')}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-foreground underline-offset-4 hover:underline"
            >
              Vista previa PDF
            </a>
          </div>
          <p className="text-sm text-muted-foreground">
            {billing.entityType === 'profesional' ? 'Profesional' : 'Empresa'} · Sin número hasta emitir.
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <InvoiceEditor
            kind={kind}
            rectified={rectified}
            documentId={doc.id}
            header={editor.header}
            lines={editor.lines}
            vatRates={vatRates.map((rate) => ({ id: rate.id, label: rate.label, rate: Number(rate.rate) }))}
            surchargeRates={surchargeRates.map((rate) => ({ id: rate.id, label: rate.label, rate: Number(rate.rate) }))}
            serverTotals={editor.serverTotals}
            initialSurcharge={editor.initialSurcharge}
            defaultVatRate={billing.defaultVatRate}
            simplifiedLimit={billing.simplifiedLimit}
            defaultPaymentTermsDays={billing.defaultPaymentTermsDays}
          />
        </div>
      </div>
    )
  }

  // Emitido o histórico: sólo lectura, con vínculos y saldo según el tipo.
  const supabase = await createClient()
  const [lines, breakdown, balance, conversions, rectifications, rectifiedRow, tenantRow, payments] = await Promise.all([
    getInvoiceLines(doc.id),
    getInvoiceBreakdown(doc.id),
    kind === 'invoice' || kind === 'credit_note' ? getDocumentBalance(doc.id) : Promise.resolve(null),
    getConversions([doc.id]),
    kind === 'invoice' ? getRectifications(tenantId, doc.id) : Promise.resolve([]),
    doc.rectified_document_id ? getDocumentAny(tenantId, doc.rectified_document_id) : Promise.resolve(null),
    supabase.from('tenants').select('delivery_note_valued').eq('id', tenantId).single(),
    kind === 'invoice' || kind === 'credit_note' ? getInvoicePayments(tenantId, doc.id) : Promise.resolve([]),
  ])

  const rectifiedOf: LinkedDoc | null = rectifiedRow
    ? {
        id: rectifiedRow.id,
        fullNumber: rectifiedRow.full_number,
        issueDate: rectifiedRow.issue_date,
        total: Number(rectifiedRow.total),
        status: rectifiedRow.status,
      }
    : null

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
    rectification_reason: doc.rectification_reason,
  }

  const conversion = conversions[doc.id] ?? null

  return (
    <DocumentReadonly
      kind={kind}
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
      companyName={active.tenant.legal_name}
      rectifiedOf={rectifiedOf}
      rectifications={rectifications.map((item) => ({
        id: item.id,
        fullNumber: item.full_number,
        issueDate: item.issue_date,
        total: item.total,
        status: item.status,
      }))}
      conversion={conversion}
      payments={payments}
      valued={kind === 'delivery_note' ? tenantRow.data?.delivery_note_valued !== false : true}
    />
  )
}
