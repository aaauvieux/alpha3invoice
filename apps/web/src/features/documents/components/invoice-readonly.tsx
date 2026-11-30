import Link from 'next/link'
import { ChevronLeft, Download, FileText } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly } from '@/lib/dates'
import { DuplicateButton } from './duplicate-button'
import { ShareDialog } from './share-dialog'
import { LegacyBadge, StatusBadge, invoiceTypeLabel } from './status-badge'

export type ReadonlyDocument = {
  id: string
  status: string
  full_number: string | null
  invoice_type: string | null
  issue_date: string | null
  operation_date: string | null
  due_date: string | null
  customer_name: string | null
  customer_email: string | null
  customer_nif: string | null
  customer_address: string | null
  customer_postal_code: string | null
  customer_city: string | null
  customer_province: string | null
  customer_country: string | null
  discount_pct: number
  irpf_rate: number
  notes: string | null
  tax_base: number
  vat_total: number
  surcharge_total: number
  irpf_amount: number
  total: number
  pdf_path: string | null
  legacy_table: string | null
}

export type ReadonlyLine = {
  id: string
  position: number
  description: string
  quantity: number
  unit_price: number
  discount_pct: number
  vat_rate: number
  surcharge_rate: number
  line_base: number | null
}

export type ReadonlyBreakdown = {
  vat_rate: number | null
  surcharge_rate: number | null
  base: number | null
  vat_amount: number | null
  surcharge_amount: number | null
}

export function InvoiceReadonly({
  doc,
  lines,
  breakdown,
  balance,
  flash,
  pdfWarning = false,
  companyName,
}: {
  doc: ReadonlyDocument
  lines: ReadonlyLine[]
  breakdown: ReadonlyBreakdown[]
  balance: number | null
  flash: { tone: 'success'; text: string } | null
  pdfWarning?: boolean
  companyName: string
}) {
  const isLegacy = doc.legacy_table !== null
  const issuedNumber = doc.full_number ?? 'Factura'

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-3">
        <Link href="/facturas" className="inline-flex items-center gap-1 text-sm text-zinc-600 hover:text-zinc-900">
          <ChevronLeft className="size-4" aria-hidden />
          Facturas
        </Link>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">{issuedNumber}</h1>
              <StatusBadge status={doc.status} />
              {isLegacy ? <LegacyBadge /> : null}
            </div>
            <p className="text-sm text-zinc-500">
              {invoiceTypeLabel(doc.invoice_type)} · Emitida el {doc.issue_date ? formatDateOnly(doc.issue_date) : '—'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`/facturas/${doc.id}/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              <FileText className="size-4" aria-hidden />
              Ver PDF
            </a>
            <a
              href={`/facturas/${doc.id}/pdf?download=1`}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              <Download className="size-4" aria-hidden />
              Descargar
            </a>
            <ShareDialog
              documentId={doc.id}
              fullNumber={doc.full_number}
              total={doc.total}
              customerName={doc.customer_name}
              customerEmail={doc.customer_email}
              companyName={companyName}
            />
            {isLegacy ? null : <DuplicateButton documentId={doc.id} />}
          </div>
        </div>
      </div>

      {flash ? (
        <Alert text={flash.text} />
      ) : null}
      {pdfWarning ? (
        <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
          La factura se emitió, pero no se pudo generar el PDF. Se volverá a intentar al abrirlo.
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-4 p-6 lg:col-span-2">
          <h2 className="text-sm font-semibold text-zinc-900">Cliente</h2>
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <Field label="Nombre / Razón social" value={doc.customer_name} />
            <Field label="NIF" value={doc.customer_nif} />
            <Field label="Dirección" value={doc.customer_address} className="sm:col-span-2" />
            <Field label="Ciudad" value={[doc.customer_postal_code, doc.customer_city].filter(Boolean).join(' ') || null} />
            <Field label="Provincia y país" value={[doc.customer_province, doc.customer_country].filter(Boolean).join(', ') || null} />
            <Field label="Fecha de operación" value={doc.operation_date ? formatDateOnly(doc.operation_date) : null} />
            <Field label="Vencimiento" value={doc.due_date ? formatDateOnly(doc.due_date) : null} />
          </dl>
        </Card>

        <Card className="space-y-4 p-6">
          <h2 className="text-sm font-semibold text-zinc-900">Cobro</h2>
          <dl className="space-y-3 text-sm">
            <Row label="Total" value={formatCurrency(doc.total)} strong />
            <Row label="Pendiente de cobro" value={balance === null ? '—' : formatCurrency(balance)} />
          </dl>
          {doc.notes ? <p className="whitespace-pre-line border-t border-zinc-200 pt-4 text-sm text-zinc-600">{doc.notes}</p> : null}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-sm">
            <thead className="bg-zinc-50 text-left text-xs font-medium text-zinc-500">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Descripción</th>
                <th className="px-4 py-3 text-right">Cant.</th>
                <th className="px-4 py-3 text-right">Precio</th>
                <th className="px-4 py-3 text-right">Dto. %</th>
                <th className="px-4 py-3 text-right">IVA %</th>
                <th className="px-4 py-3 text-right">Base</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {lines.map((line) => (
                <tr key={line.id}>
                  <td className="px-4 py-3 text-zinc-500">{line.position}</td>
                  <td className="px-4 py-3 text-zinc-900">{line.description}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{line.quantity}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(line.unit_price)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{line.discount_pct} %</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {line.vat_rate} %{line.surcharge_rate > 0 ? ` + ${line.surcharge_rate} % recargo` : ''}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-medium text-zinc-900">
                    {line.line_base === null ? '—' : formatCurrency(line.line_base)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3 p-6">
          <h2 className="text-sm font-semibold text-zinc-900">Desglose de impuestos</h2>
          {breakdown.length === 0 ? (
            <p className="text-sm text-zinc-500">Sin desglose.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {breakdown.map((row) => (
                <li key={`${row.vat_rate}-${row.surcharge_rate}`} className="flex flex-wrap justify-between gap-2 tabular-nums text-zinc-700">
                  <span>
                    Base {formatCurrency(Number(row.base ?? 0))} · IVA {row.vat_rate ?? 0} %
                    {Number(row.surcharge_rate ?? 0) > 0 ? ` · Recargo ${row.surcharge_rate} %` : ''}
                  </span>
                  <span>{formatCurrency(Number(row.vat_amount ?? 0) + Number(row.surcharge_amount ?? 0))}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-3 p-6">
          <h2 className="text-sm font-semibold text-zinc-900">Totales</h2>
          <dl className="space-y-2 text-sm">
            <Row label="Base imponible" value={formatCurrency(doc.tax_base)} />
            <Row label="IVA" value={formatCurrency(doc.vat_total)} />
            {doc.surcharge_total > 0 ? <Row label="Recargo de equivalencia" value={formatCurrency(doc.surcharge_total)} /> : null}
            {doc.irpf_amount > 0 ? <Row label={`Retención IRPF (${doc.irpf_rate} %)`} value={`−${formatCurrency(doc.irpf_amount)}`} /> : null}
            <Row label="Total" value={formatCurrency(doc.total)} strong />
          </dl>
        </Card>
      </div>
    </div>
  )
}

function Alert({ text }: { text: string }) {
  return (
    <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
      {text}
    </div>
  )
}

function Field({ label, value, className = '' }: { label: string; value: string | null; className?: string }) {
  return (
    <div className={`space-y-1 ${className}`}>
      <dt className="text-sm text-zinc-500">{label}</dt>
      <dd className="text-sm">{value ? <span className="text-zinc-900">{value}</span> : <span className="text-zinc-400">—</span>}</dd>
    </div>
  )
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? 'border-t border-zinc-200 pt-3 text-base font-semibold text-zinc-900' : 'text-zinc-700'}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}

