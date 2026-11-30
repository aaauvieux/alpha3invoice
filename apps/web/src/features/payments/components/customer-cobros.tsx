import Link from 'next/link'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly } from '@/lib/dates'
import { getCustomerCredit, getCustomerOpenInvoices, listReceipts } from '../queries'
import { methodLabel, receiptStatusBadge } from '../status'
import { PaymentBadge } from './payment-badge'

// Pestaña "Cobros" de la ficha de cliente: pendiente, vencido, saldo a favor y últimos cobros.
export async function CustomerCobros({ tenantId, customerId }: { tenantId: string; customerId: string }) {
  const [credit, open, receipts] = await Promise.all([
    getCustomerCredit(tenantId, customerId),
    getCustomerOpenInvoices(tenantId, customerId),
    listReceipts(tenantId, { q: '', desde: '', hasta: '', cliente: customerId, metodo: '', estado: 'todos', page: 1 }),
  ])
  const pending = open.reduce((sum, row) => sum + row.balance, 0)
  const overdue = open.filter((row) => row.paymentStatus === 'overdue').reduce((sum, row) => sum + row.balance, 0)
  const oldest = open[0]

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <dl className="grid flex-1 gap-3 sm:grid-cols-3">
          <Figure label="Pendiente de cobro" value={formatCurrency(pending)} />
          <Figure label="Vencido" value={formatCurrency(overdue)} tone={overdue > 0 ? 'danger' : undefined} />
          <Figure label="Saldo a favor" value={formatCurrency(credit)} />
        </dl>
        {oldest ? (
          <Link
            href={`/cobros/nuevo?factura=${oldest.id}`}
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-brand px-3.5 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Registrar cobro
          </Link>
        ) : null}
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        {receipts.rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-zinc-500">Este cliente todavía no tiene cobros registrados.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col">Cobro</TableHead>
                  <TableHead scope="col">Fecha</TableHead>
                  <TableHead scope="col">Medio</TableHead>
                  <TableHead scope="col" className="text-right">Importe</TableHead>
                  <TableHead scope="col" className="text-right">Saldo a favor</TableHead>
                  <TableHead scope="col">Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {receipts.rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="num font-medium">
                      <Link href={`/cobros/${row.id}`} className="text-brand underline-offset-4 hover:underline">
                        {row.fullNumber ?? 'Sin número'}
                      </Link>
                    </TableCell>
                    <TableCell className="num text-muted-foreground">{row.paymentDate ? formatDateOnly(row.paymentDate) : '—'}</TableCell>
                    <TableCell>{methodLabel(row.method)}</TableCell>
                    <TableCell className="num text-right">{formatCurrency(row.amount)}</TableCell>
                    <TableCell className="num text-right">{formatCurrency(row.unapplied)}</TableCell>
                    <TableCell>
                      <PaymentBadge info={receiptStatusBadge(row.status)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
      {receipts.total > receipts.rows.length ? (
        <p className="text-sm text-zinc-500">
          Mostrando {receipts.rows.length} de {receipts.total}. <Link href={`/cobros?cliente=${customerId}`} className="text-brand underline-offset-4 hover:underline">Ver todos</Link>
        </p>
      ) : null}
    </div>
  )
}

function Figure({ label, value, tone }: { label: string; value: string; tone?: 'danger' }) {
  return (
    <Card className="gap-1 p-4">
      <dt className="text-sm text-zinc-500">{label}</dt>
      <dd className={`num text-xl font-semibold ${tone === 'danger' ? 'text-red-700' : 'text-zinc-900'}`}>{value}</dd>
    </Card>
  )
}
