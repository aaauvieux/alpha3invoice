'use client'

import { runAction } from '@/lib/action-feedback'
import { useState, useTransition, type ReactNode } from 'react'
import { Receipt } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Amount, DataTable, type DataColumn, type DataRow } from '@/components/data-table'
import { RowActions } from '@/components/row-actions'
import { formatDateOnly } from '@/lib/dates'
import { customerLabel } from '../simplified'
import { invoiceDeliveryNotes } from '../actions'
import { ToneBadge } from './tone-badge'
import type { Badge as BadgeInfo } from '../lifecycle'
import { documentHref, type DocKind } from '../kinds'

export type DocListRow = {
  id: string
  number: string
  date: string | null
  customer: string | null
  total: number
  badge: BadgeInfo
  // Vínculos de conversión (número de los documentos creados desde éste).
  converted: string[]
  // Sólo albaranes: se pueden seleccionar para facturar si no están facturados ni en borrador.
  selectable: boolean
}

const COLUMNS: DataColumn[] = [
  { key: 'number', header: 'Número' },
  { key: 'date', header: 'Fecha' },
  { key: 'customer', header: 'Cliente' },
  { key: 'total', header: 'Total', align: 'right' },
  { key: 'status', header: 'Estado' },
  { key: 'converted', header: 'Convertido en', hideOnMobile: true },
]

// Tabla de documentos con tarjetas en móvil. Con "facturable" añade selección y el botón de facturar albaranes seleccionados.
export function DocList({
  rows,
  kind,
  facturable = false,
  summary,
}: {
  rows: DocListRow[]
  kind: DocKind
  facturable?: boolean
  summary?: ReactNode
}) {
  const [selected, setSelected] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const toggle = (id: string) => setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))

  function facturar() {
    setError(null)
    startTransition(async () => {
      const result = await runAction(() => invoiceDeliveryNotes({ ids: selected }), 'Factura creada a partir de los albaranes.')
      if (!result.ok) setError(result.error)
    })
  }

  const dataRows: DataRow[] = rows.map((row) => ({
    id: row.id,
    href: documentHref(kind, row.id),
    primary: row.number,
    cells: {
      date: row.date ? formatDateOnly(row.date) : '—',
      customer: <span className={row.customer ? 'block max-w-56 truncate' : 'block max-w-56 truncate italic'}>{customerLabel(row.customer)}</span>,
      total: <Amount value={row.total} />,
      status: <ToneBadge badge={row.badge} />,
      converted: row.converted.length > 0 ? row.converted.join(', ') : '—',
    },
    mobile: {
      subtitle: customerLabel(row.customer),
      meta: row.date ? formatDateOnly(row.date) : '—',
      amount: <Amount value={row.total} />,
      status: <ToneBadge badge={row.badge} />,
    },
    leading: facturable ? (
      row.selectable ? (
        <Checkbox checked={selected.includes(row.id)} onCheckedChange={() => toggle(row.id)} aria-label={`Seleccionar ${row.number}`} />
      ) : null
    ) : undefined,
    actions: <RowActions label={row.number} items={[{ label: 'Ver PDF', href: documentHref(kind, row.id, 'pdf') }]} />,
  }))

  return (
    <div className="space-y-3">
      {facturable && selected.length > 0 ? (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-foreground">
            {selected.length === 1 ? '1 albarán seleccionado' : `${selected.length} albaranes seleccionados`}
          </p>
          <Button onClick={facturar} disabled={pending}>
            <Receipt data-icon="inline-start" aria-hidden />
            {pending ? 'Creando factura…' : 'Crear factura'}
          </Button>
        </Card>
      ) : null}
      {error ? <Alert tone="error">{error}</Alert> : null}

      <DataTable
        caption={`Listado de ${kind === 'quote' ? 'presupuestos' : 'albaranes'}`}
        columns={COLUMNS}
        rows={dataRows}
        leadingHeader={facturable ? <span className="sr-only">Seleccionar</span> : undefined}
        summary={summary}
        empty={null}
      />
    </div>
  )
}
