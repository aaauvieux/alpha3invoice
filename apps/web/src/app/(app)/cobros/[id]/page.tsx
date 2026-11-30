import { Suspense } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ChevronLeft, FileText, Download } from 'lucide-react'
import * as z from 'zod'
import { Alert } from '@/components/ui/alert'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PaymentBadge } from '@/features/payments/components/payment-badge'
import { ReceiptActions } from '@/features/payments/components/receipt-actions'
import { getReceipt } from '@/features/payments/queries'
import { methodLabel, receiptStatusBadge } from '@/features/payments/status'
import { customerLabel } from '@/features/documents/simplified'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly } from '@/lib/dates'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Cobro · Alpha3Invoice' }

type Params = Promise<{ id: string }>

export default function CobroPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={null}>
      <CobroDetail params={params} />
    </Suspense>
  )
}

async function CobroDetail({ params }: { params: Params }) {
  await connection()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const receipt = await getReceipt(active.tenant.id, id)
  if (!receipt) notFound()

  const cancelled = receipt.status === 'cancelled'
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-3">
        <Link href="/cobros" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" aria-hidden />
          Cobros
        </Link>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="num text-2xl font-semibold tracking-tight text-foreground">{receipt.full_number ?? 'Cobro sin número'}</h1>
              <PaymentBadge info={receiptStatusBadge(receipt.status)} />
            </div>
            <p className="text-sm text-muted-foreground">
              {formatDateOnly(receipt.payment_date)} · {methodLabel(receipt.method)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`/cobros/${receipt.id}/pdf`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3.5 py-2 text-sm font-medium text-foreground hover:bg-muted">
              <FileText className="size-4" aria-hidden />
              Ver PDF
            </a>
            <a href={`/cobros/${receipt.id}/pdf?download=1`} className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3.5 py-2 text-sm font-medium text-foreground hover:bg-muted">
              <Download className="size-4" aria-hidden />
              Descargar
            </a>
          </div>
        </div>
        <ReceiptActions id={receipt.id} customerId={receipt.customer_id} unapplied={receipt.unapplied} status={receipt.status} />
      </div>

      {cancelled ? (
        <Alert tone="info">
          Cobro anulado{receipt.cancelled_at ? ` el ${formatDateOnly(receipt.cancelled_at.slice(0, 10))}` : ''}. Motivo: {receipt.cancel_reason ?? '—'}.
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-4 p-6 lg:col-span-2">
          <h2 className="text-sm font-semibold text-foreground">Cobro</h2>
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 text-sm">
            <div>
              <dt className="text-muted-foreground">Cliente</dt>
              <dd className="text-foreground">{customerLabel(receipt.customerName)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Referencia</dt>
              <dd className="text-foreground">{receipt.reference ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Notas</dt>
              <dd className="whitespace-pre-line text-foreground">{receipt.notes ?? '—'}</dd>
            </div>
          </dl>
        </Card>
        <Card className="space-y-3 p-6">
          <h2 className="text-sm font-semibold text-foreground">Importes</h2>
          <dl className="space-y-2 text-sm">
            <Row label="Importe cobrado" value={formatCurrency(receipt.amount)} strong />
            <Row label="Aplicado a facturas" value={formatCurrency(receipt.applied)} />
            <Row label="Saldo a favor" value={formatCurrency(receipt.unapplied)} />
          </dl>
        </Card>
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        <div className="border-b border-border p-5">
          <h2 className="text-sm font-semibold text-foreground">Facturas pagadas</h2>
        </div>
        {receipt.allocations.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">Este cobro no está aplicado a ninguna factura.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col">Factura</TableHead>
                  <TableHead scope="col">Emisión</TableHead>
                  <TableHead scope="col" className="text-right">Total factura</TableHead>
                  <TableHead scope="col" className="text-right">Aplicado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {receipt.allocations.map((row) => (
                  <TableRow key={row.documentId}>
                    <TableCell className="num font-medium">
                      <Link href={`/facturas/${row.documentId}`} className="text-brand underline-offset-4 hover:underline">
                        {row.fullNumber ?? 'Sin número'}
                      </Link>
                    </TableCell>
                    <TableCell className="num text-muted-foreground">{row.issueDate ? formatDateOnly(row.issueDate) : '—'}</TableCell>
                    <TableCell className="num text-right">{formatCurrency(row.total)}</TableCell>
                    <TableCell className="num text-right font-medium">{formatCurrency(row.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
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
