import Link from 'next/link'
import { Download, FileText } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly } from '@/lib/dates'
import { lineHref, summarizeLines, toStatementLines, balanceText, money } from '../statement'
import { getCustomerBalanceTotals, getCustomerOverdueRows, getStatementRows } from '../queries'
import { PERIOD_LABELS, PERIOD_PRESETS, type Period } from '../periods'
import { StatementShareDialog } from './statement-share-dialog'
import { PaymentBadge } from '../../payments/components/payment-badge'
import { paymentStatusBadge } from '../../payments/status'

export type CustomerStatementProps = {
  tenantId: string
  customer: { id: string; legal_name: string; nif: string | null; email: string | null }
  companyName: string
  todayYmd: string
  period: Period
  // Valores crudos de la URL, para que enlaces, PDF y CSV usen exactamente el mismo periodo.
  periodo: string
  desde: string
  hasta: string
  error: string | null
}

const PERIOD_CHOICES = PERIOD_PRESETS.filter((preset) => preset !== 'custom')

// Estado de cuenta de un cliente: periodo, resumen, movimientos y facturas vencidas.
export async function CustomerStatement(props: CustomerStatementProps) {
  const { tenantId, customer, period } = props
  const [rows, balances, overdue] = await Promise.all([
    getStatementRows(tenantId, customer.id, period.from, period.to),
    getCustomerBalanceTotals(tenantId, customer.id),
    getCustomerOverdueRows(tenantId, customer.id),
  ])
  const lines = toStatementLines(rows)
  const summary = summarizeLines(lines)

  const query = new URLSearchParams({ periodo: period.preset })
  if (period.preset === 'custom' && period.from && period.to) {
    query.set('desde', period.from)
    query.set('hasta', period.to)
  }
  const qs = query.toString()

  return (
    <div className="space-y-6">
      {props.error ? <Alert tone="error">{props.error}</Alert> : null}

      <div className="flex flex-col gap-4">
        <nav aria-label="Periodo del estado de cuenta" className="flex flex-wrap gap-1 rounded-lg border border-zinc-200 bg-white p-1 text-sm">
          {PERIOD_CHOICES.map((preset) => {
            const selected = preset === period.preset
            return (
              <Link
                key={preset}
                href={`/clientes/${customer.id}?tab=cuenta&periodo=${preset}`}
                aria-current={selected ? 'true' : undefined}
                className={`rounded-md px-3 py-1.5 ${selected ? 'bg-brand font-medium text-white' : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'}`}
              >
                {PERIOD_LABELS[preset]}
              </Link>
            )
          })}
        </nav>

        <form method="get" action={`/clientes/${customer.id}`} className="flex flex-wrap items-end gap-3 text-sm">
          <input type="hidden" name="tab" value="cuenta" />
          <input type="hidden" name="periodo" value="custom" />
          <label className="flex flex-col gap-1 text-zinc-600">
            Desde
            <input type="date" name="desde" defaultValue={period.preset === 'custom' ? period.from ?? '' : ''} className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-zinc-900" />
          </label>
          <label className="flex flex-col gap-1 text-zinc-600">
            Hasta
            <input type="date" name="hasta" defaultValue={period.preset === 'custom' ? period.to ?? '' : ''} className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-zinc-900" />
          </label>
          <button type="submit" className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 font-medium text-zinc-800 hover:bg-zinc-50">
            Aplicar fechas
          </button>
        </form>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-zinc-500">
          Periodo: <span className="font-medium text-zinc-900">{period.label}</span>
          {period.from || period.to ? ` · ${period.from ? formatDateOnly(period.from, 'short') : 'inicio'} – ${period.to ? formatDateOnly(period.to, 'short') : 'hoy'}` : ''}
        </p>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/clientes/${customer.id}/estado/pdf?${qs}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
          >
            <FileText className="size-4" aria-hidden />
            PDF
          </a>
          <a
            href={`/clientes/${customer.id}/estado/csv?${qs}`}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
          >
            <Download className="size-4" aria-hidden />
            Exportar CSV
          </a>
          <StatementShareDialog
            customerId={customer.id}
            periodo={period.preset}
            desde={period.preset === 'custom' ? (period.from ?? '') : ''}
            hasta={period.preset === 'custom' ? (period.to ?? '') : ''}
            customerName={customer.legal_name}
            customerEmail={customer.email}
            companyName={props.companyName}
            generatedOn={formatDateOnly(props.todayYmd, 'short')}
            closing={summary.closing}
          />
        </div>
      </div>

      <dl className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Figure label="Saldo anterior" value={balanceText(summary.opening)} />
        <Figure label="Cargos del periodo" value={formatCurrency(summary.charges)} />
        <Figure label="Abonos del periodo" value={formatCurrency(summary.credits)} />
        <Figure label="Saldo final" value={balanceText(summary.closing)} strong />
        <Figure label="Vencido" value={formatCurrency(balances.overdue)} tone={balances.overdue > 0 ? 'danger' : undefined} />
        <Figure label="Saldo a favor" value={formatCurrency(balances.unapplied)} />
      </dl>

      <Card className="gap-0 overflow-hidden p-0">
        {lines.length === 0 ? (
          <p className="p-6 text-center text-sm text-zinc-500">No hay movimientos en este periodo.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col">Fecha</TableHead>
                  <TableHead scope="col">Documento</TableHead>
                  <TableHead scope="col">Concepto</TableHead>
                  <TableHead scope="col" className="text-right">Cargo</TableHead>
                  <TableHead scope="col" className="text-right">Abono</TableHead>
                  <TableHead scope="col" className="text-right">Saldo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.map((line) => {
                  const href = lineHref(line)
                  const opening = line.kind === 'opening'
                  return (
                    <TableRow key={line.key} className={opening ? 'bg-zinc-50 font-medium hover:bg-zinc-50' : undefined}>
                      <TableCell className="num text-muted-foreground">{line.date ? formatDateOnly(line.date, 'short') : ''}</TableCell>
                      <TableCell className="num font-medium">
                        {href && line.number ? (
                          <Link href={href} className="text-brand underline-offset-4 hover:underline">
                            {line.number}
                          </Link>
                        ) : (
                          (line.number ?? '')
                        )}
                      </TableCell>
                      <TableCell className={opening ? 'italic' : undefined}>{line.description}</TableCell>
                      <TableCell className="num text-right">{line.debit ? money(line.debit) : ''}</TableCell>
                      <TableCell className="num text-right">{line.credit ? money(line.credit) : ''}</TableCell>
                      <TableCell className="num text-right font-medium">{balanceText(line.balance)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {overdue.length > 0 ? (
        <Card className="gap-0 overflow-hidden p-0">
          <div className="border-b border-border p-5">
            <h3 className="text-sm font-semibold text-foreground">Facturas vencidas</h3>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col">Factura</TableHead>
                  <TableHead scope="col">Vencimiento</TableHead>
                  <TableHead scope="col" className="text-right">Días de retraso</TableHead>
                  <TableHead scope="col" className="text-right">Pendiente</TableHead>
                  <TableHead scope="col">Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overdue.map((row, index) => (
                  <TableRow key={`${index}-${row.number}`}>
                    <TableCell className="num font-medium">{row.number ?? 'Sin número'}</TableCell>
                    <TableCell className="num text-muted-foreground">{row.dueDate ? formatDateOnly(row.dueDate, 'short') : '—'}</TableCell>
                    <TableCell className="num text-right">{row.daysOverdue}</TableCell>
                    <TableCell className="num text-right font-medium">{formatCurrency(row.pending)}</TableCell>
                    <TableCell>
                      <PaymentBadge info={paymentStatusBadge('overdue')} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      ) : null}
    </div>
  )
}

function Figure({ label, value, tone, strong = false }: { label: string; value: string; tone?: 'danger'; strong?: boolean }) {
  return (
    <Card className="gap-1 p-4">
      <dt className="text-sm text-zinc-500">{label}</dt>
      <dd className={`num text-xl ${strong ? 'font-bold' : 'font-semibold'} ${tone === 'danger' ? 'text-red-700' : 'text-zinc-900'}`}>{value}</dd>
    </Card>
  )
}
