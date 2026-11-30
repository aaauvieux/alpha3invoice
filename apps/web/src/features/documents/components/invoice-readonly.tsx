import Link from 'next/link'
import { ChevronLeft, Download, FileText } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly, todayInMadrid } from '@/lib/dates'
import { customerLabel } from '../simplified'
import { KIND_LABEL, KIND_PLURAL, documentHref, type DocKind } from "../kinds"
import { creditNoteBadge, convertedBadge, deliveryBadge, quoteBadge, type Badge as BadgeInfo } from '../lifecycle'
import { DuplicateButton } from './duplicate-button'
import { ShareDialog } from './share-dialog'
import { FacturarButton, QuoteConvertActions, QuoteStatusActions, RectifyDialog } from './document-actions'
import { LegacyBadge, StatusBadge, invoiceTypeLabel } from './status-badge'
import { PaymentBadge } from '../../payments/components/payment-badge'
import { paymentStatusBadge, methodLabel } from '../../payments/status'
import { cn } from '@/lib/utils'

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
  rectification_reason: string | null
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

export type LinkedDoc = { id: string; fullNumber: string | null; issueDate: string | null; total: number; status: string }

export type ReadonlyBalance = { total: number; paid: number; rectified: number; balance: number; paymentStatus: string | null; dueDate: string | null }

// Cobro que aplica a la factura (recibo).
export type ReadonlyPayment = { id: string; fullNumber: string | null; paymentDate: string | null; method: string; status: string; amount: number }

export type ReadonlyConversion = { convertedCount: number; targetNumbers: string[]; invoiced: boolean }

// Vista de solo lectura de un documento emitido (o histórico) de cualquier tipo.
export function DocumentReadonly({
  kind,
  doc,
  lines,
  breakdown,
  balance,
  companyName,
  rectifiedOf,
  rectifications,
  conversion,
  valued,
  payments,
}: {
  kind: DocKind
  doc: ReadonlyDocument
  lines: ReadonlyLine[]
  breakdown: ReadonlyBreakdown[]
  balance: ReadonlyBalance | null
  companyName: string
  rectifiedOf: LinkedDoc | null
  rectifications: LinkedDoc[]
  conversion: ReadonlyConversion | null
  valued: boolean
  payments: ReadonlyPayment[]
}) {
  const isLegacy = doc.legacy_table !== null
  const number = doc.full_number ?? `${KIND_LABEL[kind]} sin número`
  const simplified = doc.invoice_type === 'F2'
  const badge = kindBadge(kind, doc, conversion, todayInMadrid())
  const showCobro = kind === 'invoice' || kind === 'credit_note'
  const pdfHref = documentHref(kind, doc.id, 'pdf')
  const canRectify = kind === 'invoice' && !isLegacy && doc.status !== 'draft'
  const listHref = documentHref(kind)

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-3">
        <Link href={listHref} className="inline-flex items-center gap-1 text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-300">
          <ChevronLeft className="size-4" aria-hidden />
          {KIND_PLURAL[kind]}
        </Link>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="num text-2xl font-semibold tracking-tight text-foreground">{number}</h1>
              {kind === 'invoice' && doc.status !== 'draft' ? <PaymentBadge info={paymentStatusBadge(balance?.paymentStatus)} /> : kind === 'invoice' ? <StatusBadge status={doc.status} /> : <BadgeChip badge={badge} />}
              {conversion?.convertedCount && kind === 'quote' ? <BadgeChip badge={convertedBadge()} /> : null}
              {simplified && kind === 'invoice' ? <Badge variant="outline">Simplificada</Badge> : null}
              {isLegacy ? <LegacyBadge /> : null}
            </div>
            <p className="text-sm text-muted-foreground">
              {kind === 'invoice' ? invoiceTypeLabel(doc.invoice_type) : KIND_LABEL[kind]}
              {doc.invoice_type && kind === 'credit_note' ? ` · ${doc.invoice_type}` : ''}
              {' · '}
              {kind === 'quote' ? 'Emitido' : 'Emitida'} el {doc.issue_date ? formatDateOnly(doc.issue_date) : '—'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={pdfHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3.5 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              <FileText className="size-4" aria-hidden />
              Ver PDF
            </a>
            <a
              href={`${pdfHref}?download=1`}
              className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3.5 py-2 text-sm font-medium text-foreground hover:bg-muted"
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
            {canRectify ? <RectifyDialog documentId={doc.id} simplified={simplified} /> : null}
          </div>
        </div>
      </div>

      {kind === 'credit_note' && rectifiedOf ? (
        <Card className="space-y-1 p-5 text-sm">
          <p className="text-foreground">
            Rectifica la factura{' '}
            <Link href={documentHref('credit_note', rectifiedOf.id)} className="font-medium text-brand underline-offset-4 hover:underline">
              {rectifiedOf.fullNumber ?? 'sin número'}
            </Link>{' '}
            del {rectifiedOf.issueDate ? formatDateOnly(rectifiedOf.issueDate, 'short') : 'sin fecha'}
          </p>
          <p className="text-muted-foreground">Tipo {doc.invoice_type ?? '—'} · Rectificación por diferencias</p>
          {doc.rectification_reason ? <p className="text-muted-foreground">Motivo: {doc.rectification_reason}</p> : null}
        </Card>
      ) : null}

      {kind === 'invoice' && rectifications.length > 0 ? (
        <Card className="space-y-2 p-5 text-sm">
          <p className="font-medium text-foreground">Rectificada por</p>
          <ul className="space-y-1">
            {rectifications.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2">
                <Link href={documentHref('invoice', item.id)} className="num font-medium text-brand underline-offset-4 hover:underline">
                  {item.fullNumber ?? 'Rectificativa'}
                </Link>
                <span className="num text-destructive">{formatCurrency(item.total)}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {kind === 'quote' && doc.status !== 'draft' && !isLegacy ? (
        <Card className="space-y-4 p-5">
          <h2 className="text-sm font-semibold text-foreground">Estado del presupuesto</h2>
          <QuoteStatusActions id={doc.id} status={doc.status} />
          {conversion && conversion.targetNumbers.length > 0 ? (
            <p className="text-sm text-muted-foreground">Convertido en {conversion.targetNumbers.join(', ')}.</p>
          ) : (
            <QuoteConvertActions id={doc.id} />
          )}
        </Card>
      ) : null}

      {kind === 'delivery_note' && doc.status !== 'draft' && !isLegacy ? (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-sm text-foreground">
            {conversion?.invoiced ? `Facturado en ${conversion.targetNumbers.join(', ')}.` : 'Pendiente de facturar.'}
          </p>
          {conversion?.invoiced ? null : <FacturarButton id={doc.id} />}
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-4 p-6 lg:col-span-2">
          <h2 className="text-sm font-semibold text-foreground">Cliente</h2>
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <Field
              label="Nombre / Razón social"
              value={doc.customer_name ? doc.customer_name : kind === 'invoice' && simplified ? customerLabel(null) : null}
            />
            <Field label="NIF" value={doc.customer_nif} />
            <Field label="Dirección" value={doc.customer_address} className="sm:col-span-2" />
            <Field label="Ciudad" value={[doc.customer_postal_code, doc.customer_city].filter(Boolean).join(' ') || null} />
            <Field label="Provincia y país" value={[doc.customer_province, doc.customer_country].filter(Boolean).join(', ') || null} />
            <Field label="Fecha de operación" value={doc.operation_date ? formatDateOnly(doc.operation_date) : null} />
            {kind !== 'credit_note' ? (
              <Field label={kind === 'quote' ? 'Válido hasta' : 'Vencimiento'} value={doc.due_date ? formatDateOnly(doc.due_date) : null} />
            ) : null}
          </dl>
        </Card>

        {showCobro ? (
          <Card className="space-y-4 p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-foreground">Cobro</h2>
              {kind === 'invoice' && balance && balance.balance > 0 && !isLegacy ? (
                <Button asChild size="sm">
                  <Link href={`/cobros/nuevo?factura=${doc.id}`}>Registrar cobro</Link>
                </Button>
              ) : null}
            </div>
            <dl className="space-y-3 text-sm">
              <Row label="Total" value={formatCurrency(doc.total)} strong />
              {balance ? (
                <>
                  <Row label="Cobrado" value={formatCurrency(balance.paid)} />
                  {balance.rectified !== 0 ? <Row label="Rectificado" value={formatCurrency(balance.rectified)} /> : null}
                  <Row label="Pendiente de cobro" value={formatCurrency(balance.balance)} />
                </>
              ) : (
                <Row label="Pendiente de cobro" value="—" />
              )}
              <div className="flex items-baseline justify-between gap-4 text-foreground/80">
                <dt>Vencimiento</dt>
                <dd className="num">{balance?.dueDate ? formatDateOnly(balance.dueDate) : doc.due_date ? formatDateOnly(doc.due_date) : 'Sin vencimiento'}</dd>
              </div>
            </dl>
            {payments.length > 0 ? (
              <div className="space-y-2 border-t border-border pt-4">
                <p className="text-sm font-medium text-foreground">Cobros aplicados</p>
                <ul className="space-y-1.5 text-sm">
                  {payments.map((payment) => (
                    <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2">
                      <Link href={`/cobros/${payment.id}`} className="num font-medium text-brand underline-offset-4 hover:underline">
                        {payment.fullNumber ?? 'Cobro'}
                      </Link>
                      <span className="text-muted-foreground">
                        {payment.paymentDate ? formatDateOnly(payment.paymentDate) : '—'} · {methodLabel(payment.method)}
                      </span>
                      <span className="num">{formatCurrency(payment.amount)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Card>
        ) : (
          <Card className="space-y-3 p-6">
            <h2 className="text-sm font-semibold text-foreground">Notas</h2>
            <p className="text-sm text-muted-foreground">{doc.notes ?? 'Sin notas.'}</p>
          </Card>
        )}
      </div>

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="sticky top-0 z-10 bg-card text-left text-xs font-medium text-muted-foreground">
              <tr className="border-b border-border">
                <th scope="col" className="px-4 py-3">#</th>
                <th scope="col" className="px-4 py-3">Descripción</th>
                <th scope="col" className="px-4 py-3 text-right">Cant.</th>
                {valued ? (
                  <>
                    <th scope="col" className="px-4 py-3 text-right">Precio</th>
                    <th scope="col" className="px-4 py-3 text-right">Dto. %</th>
                    <th scope="col" className="px-4 py-3 text-right">IVA %</th>
                    <th scope="col" className="px-4 py-3 text-right">Base</th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {lines.map((line) => {
                const heading = line.quantity === 0 && line.unit_price === 0
                return (
                  <tr key={line.id} className={cn(heading && 'bg-muted/60 font-semibold')}>
                    <td className="px-4 py-3 text-muted-foreground">{line.position}</td>
                    <td className="px-4 py-3 text-foreground">{line.description}</td>
                    {heading ? (
                      <td colSpan={valued ? 5 : 1} />
                    ) : (
                      <>
                        <td className="num px-4 py-3 text-right">{line.quantity}</td>
                        {valued ? (
                          <>
                            <td className="num px-4 py-3 text-right">{formatCurrency(line.unit_price)}</td>
                            <td className="num px-4 py-3 text-right">{line.discount_pct} %</td>
                            <td className="num px-4 py-3 text-right">
                              {line.vat_rate} %{line.surcharge_rate > 0 ? ` + ${line.surcharge_rate} % recargo` : ''}
                            </td>
                            <td className="num px-4 py-3 text-right font-medium text-foreground">
                              {line.line_base === null ? '—' : formatCurrency(line.line_base)}
                            </td>
                          </>
                        ) : null}
                      </>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {valued ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-3 p-6">
            <h2 className="text-sm font-semibold text-foreground">Desglose de impuestos</h2>
            {breakdown.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sin desglose.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {breakdown.map((row) => (
                  <li key={`${row.vat_rate}-${row.surcharge_rate}`} className="num flex flex-wrap justify-between gap-2 text-foreground">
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
            <h2 className="text-sm font-semibold text-foreground">Totales</h2>
            <dl className="space-y-2 text-sm">
              <Row label="Base imponible" value={formatCurrency(doc.tax_base)} />
              <Row label="IVA" value={formatCurrency(doc.vat_total)} />
              {doc.surcharge_total !== 0 ? <Row label="Recargo de equivalencia" value={formatCurrency(doc.surcharge_total)} /> : null}
              {doc.irpf_amount > 0 ? <Row label={`Retención IRPF (${doc.irpf_rate} %)`} value={`−${formatCurrency(doc.irpf_amount)}`} /> : null}
              <Row label={kind === 'quote' ? 'Total presupuesto' : kind === 'credit_note' ? 'Total rectificado' : 'Total'} value={formatCurrency(doc.total)} strong />
            </dl>
            {simplified && kind === 'invoice' ? <p className="text-xs text-muted-foreground">IVA incluido en el total.</p> : null}
          </Card>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Albarán sin valorar: no muestra precios ni importes.</p>
      )}

    </div>
  )
}

function kindBadge(kind: DocKind, doc: ReadonlyDocument, conversion: ReadonlyConversion | null, todayYmd: string): BadgeInfo {
  if (kind === 'quote') return quoteBadge({ status: doc.status, validUntil: doc.due_date, todayYmd })
  if (kind === 'delivery_note') return deliveryBadge({ status: doc.status, invoiced: conversion?.invoiced === true })
  if (kind === 'credit_note') return creditNoteBadge(doc.status)
  return { label: doc.status, tone: 'draft' }
}

function BadgeChip({ badge }: { badge: BadgeInfo }) {
  return (
    <Badge variant="outline" className="border-transparent font-medium">
      {badge.label}
    </Badge>
  )
}

function Field({ label, value, className = '' }: { label: string; value: string | null; className?: string }) {
  return (
    <div className={`space-y-1 ${className}`}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm">{value ? <span className="text-foreground">{value}</span> : <span className="text-muted-foreground">—</span>}</dd>
    </div>
  )
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? 'border-t border-border pt-3 text-base font-semibold text-foreground' : 'text-foreground/80'}`}>
      <dt>{label}</dt>
      <dd className="num">{value}</dd>
    </div>
  )
}
