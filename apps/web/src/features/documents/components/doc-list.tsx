'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Receipt } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatCurrency } from '@/lib/format'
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

// Tabla de documentos. Con "facturable" añade selección y el botón de facturar albaranes seleccionados.
export function DocList({ rows, kind, facturable = false }: { rows: DocListRow[]; kind: DocKind; facturable?: boolean }) {
  const [selected, setSelected] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const toggle = (id: string) => setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))

  function facturar() {
    setError(null)
    startTransition(async () => {
      const result = await invoiceDeliveryNotes({ ids: selected })
      if (!result.ok) setError(result.error)
    })
  }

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

      <Card className="gap-0 overflow-hidden p-0">
        <div className="max-h-[70vh] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card">
              <TableRow className="hover:bg-transparent">
                {facturable ? <TableHead scope="col" className="w-10" aria-label="Seleccionar" /> : null}
                <TableHead scope="col">Número</TableHead>
                <TableHead scope="col">Fecha</TableHead>
                <TableHead scope="col">Cliente</TableHead>
                <TableHead scope="col" className="text-right">Total</TableHead>
                <TableHead scope="col">Estado</TableHead>
                <TableHead scope="col">Convertido en</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id} className="relative">
                  {facturable ? (
                    <TableCell>
                      {row.selectable ? (
                        <Checkbox
                          checked={selected.includes(row.id)}
                          onCheckedChange={() => toggle(row.id)}
                          aria-label={`Seleccionar ${row.number}`}
                        />
                      ) : null}
                    </TableCell>
                  ) : null}
                  <TableCell className="num font-medium text-foreground">
                    <Link href={documentHref(kind, row.id)} className="after:absolute after:inset-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                      {row.number}
                    </Link>
                  </TableCell>
                  <TableCell className="num text-muted-foreground">{row.date ? formatDateOnly(row.date) : '—'}</TableCell>
                  <TableCell className={row.customer ? 'max-w-56 truncate' : 'max-w-56 truncate italic text-muted-foreground'}>
                    {customerLabel(row.customer)}
                  </TableCell>
                  <TableCell className={`num text-right font-medium ${row.total < 0 ? 'text-destructive' : ''}`}>{formatCurrency(row.total)}</TableCell>
                  <TableCell>
                    <ToneBadge badge={row.badge} />
                  </TableCell>
                  <TableCell className="num text-muted-foreground">{row.converted.length > 0 ? row.converted.join(', ') : '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  )
}

