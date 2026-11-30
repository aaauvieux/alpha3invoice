'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ArrowDownWideNarrow } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Amount, DataTable, SummaryGrid } from '@/components/data-table'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly } from '@/lib/dates'
import { customerLabel } from '../../documents/simplified'
import { BUCKETS, BUCKET_LABELS, agingByCustomer, agingTotals, sortAging, type AgingRow, type AgingSort, type Bucket } from '../aging'

type Selection = { customerId: string; customerName: string | null; bucket: Bucket }

// Tabla de antigüedad por cliente: búsqueda, orden por total o +90, y detalle de facturas al pulsar un importe.
export function AgingReport({ rows, includeLegacy }: { rows: AgingRow[]; includeLegacy: boolean }) {
  const [sort, setSort] = useState<AgingSort>('total')
  const [query, setQuery] = useState('')
  const [selection, setSelection] = useState<Selection | null>(null)

  const totals = useMemo(() => agingTotals(rows, includeLegacy), [rows, includeLegacy])
  const list = useMemo(() => {
    const term = query.trim().toLowerCase()
    const filtered = agingByCustomer(rows, includeLegacy).filter((item) =>
      term === '' ? true : customerLabel(item.customerName).toLowerCase().includes(term)
    )
    return sortAging(filtered, sort)
  }, [rows, includeLegacy, query, sort])

  const detail = useMemo(() => {
    if (!selection) return []
    return rows
      .filter(
        (row) =>
          row.customerId === selection.customerId &&
          row.bucket === selection.bucket &&
          row.balance > 0 &&
          (includeLegacy || !row.isLegacy)
      )
      .sort((a, b) => b.daysOverdue - a.daysOverdue)
  }, [rows, selection, includeLegacy])

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar cliente"
          aria-label="Buscar cliente"
          className="sm:max-w-xs"
        />
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <ArrowDownWideNarrow className="size-4" aria-hidden />
          Ordenar por
          <Button variant={sort === 'total' ? 'secondary' : 'ghost'} size="sm" aria-pressed={sort === 'total'} onClick={() => setSort('total')}>
            Total
          </Button>
          <Button variant={sort === 'over90' ? 'secondary' : 'ghost'} size="sm" aria-pressed={sort === 'over90'} onClick={() => setSort('over90')}>
            +90 días
          </Button>
        </div>
      </div>

      <DataTable
        caption="Antigüedad de saldos por cliente"
        columns={[
          { key: 'total', header: 'Total', align: 'right' },
          ...BUCKETS.map((bucket) => ({ key: bucket, header: BUCKET_LABELS[bucket], align: 'right' as const, hideOnMobile: true })),
          { key: 'count', header: 'Facturas', align: 'right', hideOnMobile: true },
        ]}
        rows={list.map((item) => ({
          id: item.customerId || 'sin-cliente',
          href: item.customerId ? `/clientes/${item.customerId}?tab=cuenta` : undefined,
          primary: customerLabel(item.customerName),
          cells: {
            total: <Amount value={item.total} />,
            ...Object.fromEntries(
              BUCKETS.map((bucket) => [
                bucket,
                item.buckets[bucket] > 0 ? (
                  <button
                    type="button"
                    onClick={() => setSelection({ customerId: item.customerId, customerName: item.customerName, bucket })}
                    aria-label={`${customerLabel(item.customerName)}, ${BUCKET_LABELS[bucket]} días: ${formatCurrency(item.buckets[bucket])}. Ver facturas`}
                    className="num underline-offset-4 hover:text-brand hover:underline"
                  >
                    {formatCurrency(item.buckets[bucket])}
                  </button>
                ) : (
                  <span className="num text-muted-foreground">—</span>
                ),
              ])
            ),
            count: String(item.count),
          },
          mobile: {
            subtitle: BUCKETS.filter((bucket) => item.buckets[bucket] > 0 && bucket !== 'current')
              .map((bucket) => `${BUCKET_LABELS[bucket]}: ${formatCurrency(item.buckets[bucket])}`)
              .join(' · ') || undefined,
            meta: `${item.count} facturas`,
            amount: <Amount value={item.total} />,
          },
        }))}
        summary={
          <SummaryGrid
            items={[
              ...BUCKETS.map((bucket) => ({ label: BUCKET_LABELS[bucket], value: formatCurrency(totals[bucket]) })),
              { label: 'Total', value: formatCurrency(totals.total) },
            ]}
          />
        }
        empty={
          <p className="p-6 text-center text-sm text-muted-foreground">
            {rows.length === 0 ? 'No hay facturas con saldo pendiente.' : 'Ningún cliente coincide con la búsqueda.'}
          </p>
        }
      />

      <Sheet open={selection !== null} onOpenChange={(open) => !open && setSelection(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{selection ? customerLabel(selection.customerName) : ''}</SheetTitle>
            <SheetDescription>
              {selection ? `Facturas con ${BUCKET_LABELS[selection.bucket]} días de retraso` : ''}
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-3 px-4">
            {detail.map((row) => (
              <div key={row.documentId} className="rounded-lg border border-border p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/facturas/${row.documentId}`} className="num font-medium text-brand underline-offset-4 hover:underline">
                    {row.fullNumber ?? 'Sin número'}
                  </Link>
                  <span className="num font-semibold">{formatCurrency(row.balance)}</span>
                </div>
                <p className="mt-1 text-muted-foreground">
                  Emisión {row.issueDate ? formatDateOnly(row.issueDate, 'short') : '—'} · Vence{' '}
                  {row.dueDate ? formatDateOnly(row.dueDate, 'short') : '—'}
                  {row.daysOverdue > 0 ? ` · ${row.daysOverdue} días de retraso` : ''}
                </p>
                <div className="mt-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/cobros/nuevo?factura=${row.documentId}`}>Registrar cobro</Link>
                  </Button>
                </div>
              </div>
            ))}
            {detail.length === 0 ? <p className="text-sm text-muted-foreground">No hay facturas en este tramo.</p> : null}
          </div>
          {selection?.customerId ? (
            <SheetFooter>
              <Button asChild variant="ghost">
                <Link href={`/clientes/${selection.customerId}?tab=cuenta`}>Ver estado de cuenta</Link>
              </Button>
            </SheetFooter>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  )
}
