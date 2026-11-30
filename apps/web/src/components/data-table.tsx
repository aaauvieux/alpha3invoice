import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'

// Modelo común de listado: tabla en escritorio y tarjetas apiladas en móvil (< 768 px), con los mismos datos y enlaces.

export type DataColumn = {
  key: string
  header: ReactNode
  align?: 'left' | 'right'
  // Columnas que sólo aparecen en escritorio (en la tarjeta móvil se resumen con title/subtitle/meta).
  hideOnMobile?: boolean
}

export type DataRow = {
  id: string
  // Destino del enlace de la fila (la primera celda lleva el enlace accesible). Sin destino, texto plano.
  href?: string
  // Texto de la primera celda (identificador principal).
  primary: ReactNode
  // Contenido de cada celda por clave de columna. La clave del identificador no se repite aquí.
  cells: Record<string, ReactNode>
  // Tarjeta móvil: título (enlazado), subtítulo (cliente), meta (fecha) y estado/importe.
  mobile: { subtitle?: ReactNode; meta?: ReactNode; amount?: ReactNode; status?: ReactNode }
  // Celda previa a las columnas (p. ej. selección). Sólo escritorio.
  leading?: ReactNode
  // Acciones (menú de tres puntos), ya renderizadas por un componente cliente.
  actions?: ReactNode
}

export function DataTable({
  columns,
  rows,
  caption,
  summary,
  empty,
  leadingHeader,
}: {
  columns: DataColumn[]
  rows: DataRow[]
  caption: string
  summary?: ReactNode
  empty: ReactNode
  leadingHeader?: ReactNode
}) {
  if (rows.length === 0) return <>{empty}</>
  const rest = columns.slice(1)
  return (
    <div className="space-y-3">
      {/* Escritorio: tabla con cabecera fija. */}
      <Card className="hidden gap-0 overflow-hidden p-0 md:block">
        <div className="max-h-[70vh] overflow-auto">
          <Table>
            <caption className="sr-only">{caption}</caption>
            <TableHeader className="sticky top-0 z-10 bg-card">
              <TableRow className="hover:bg-transparent">
                {leadingHeader ? <TableHead scope="col" className="w-10">{leadingHeader}</TableHead> : null}
                {columns.map((column) => (
                  <TableHead key={column.key} scope="col" className={cn(column.align === 'right' && 'text-right')}>
                    {column.header}
                  </TableHead>
                ))}
                <TableHead scope="col" className="w-10">
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id} className="relative hover:bg-muted/50">
                  {row.leading !== undefined ? <TableCell>{row.leading}</TableCell> : leadingHeader ? <TableCell /> : null}
                  <TableCell className="font-medium text-foreground">
                    {row.href ? (
                      <a href={row.href} className="num outline-none after:absolute after:inset-0 focus-visible:ring-3 focus-visible:ring-ring/50">
                        {row.primary}
                      </a>
                    ) : (
                      <span className="num">{row.primary}</span>
                    )}
                  </TableCell>
                  {rest.map((column) => (
                    <TableCell
                      key={column.key}
                      className={cn(column.align === 'right' && 'num text-right', column.align === 'right' ? '' : 'text-muted-foreground')}
                    >
                      {row.cells[column.key] ?? '—'}
                    </TableCell>
                  ))}
                  <TableCell className="relative z-10">{row.actions}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {summary ? <div className="border-t border-border p-4">{summary}</div> : null}
      </Card>

      {/* Móvil: tarjetas apiladas con los mismos enlaces. */}
      <ul className="space-y-3 md:hidden" aria-label={caption}>
        {rows.map((row) => (
          <li key={row.id} className="relative">
            <article className="relative rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  {row.href ? (
                    <a href={row.href} className="num block font-medium text-foreground outline-none after:absolute after:inset-0 focus-visible:ring-3 focus-visible:ring-ring/50">
                      {row.primary}
                    </a>
                  ) : (
                    <p className="num font-medium text-foreground">{row.primary}</p>
                  )}
                  {row.mobile.subtitle ? <p className="truncate text-sm text-muted-foreground">{row.mobile.subtitle}</p> : null}
                  {row.mobile.meta ? <p className="num text-xs text-muted-foreground">{row.mobile.meta}</p> : null}
                </div>
                <div className="relative z-10 shrink-0">{row.actions}</div>
              </div>
              {row.mobile.amount !== undefined || row.mobile.status !== undefined ? (
                <div className="mt-3 flex items-center justify-between gap-3">
                  <div>{row.mobile.status}</div>
                  <div className="num text-right font-medium">{row.mobile.amount}</div>
                </div>
              ) : null}
            </article>
          </li>
        ))}
      </ul>
      {summary ? <div className="rounded-xl border border-border bg-card p-4 md:hidden">{summary}</div> : null}
    </div>
  )
}

// Importe en tabla: cifras tabulares y negativos en rojo.
export function Amount({ value }: { value: number }) {
  return <span className={cn('num', value < 0 && 'text-destructive')}>{formatCurrency(value)}</span>
}

// Totales del listado: pares etiqueta/valor en rejilla (visible en escritorio y en móvil).
export function SummaryGrid({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{item.label}</dt>
          <dd className="num truncate text-sm font-semibold text-foreground">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
