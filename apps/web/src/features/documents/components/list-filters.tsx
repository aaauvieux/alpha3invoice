'use client'

import { Input } from '@/components/ui/input'
import { DateField } from '@/components/ui/date-field'
import { Label } from '@/components/ui/label'
import { CustomerFilter } from './customer-filter'
import type { CustomerHit } from '../actions'

// Filtros de listados de documentos: búsqueda, rango de fechas y cliente buscable. GET: los filtros viven en la URL.
export function DocumentListFilters({
  basePath,
  q,
  desde,
  hasta,
  customer,
  tab,
}: {
  basePath: string
  q: string
  desde: string
  hasta: string
  customer: CustomerHit | null
  tab: string
}) {
  return (
    <form method="get" action={basePath} className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_repeat(3,minmax(0,1fr))_auto] xl:items-end">
      {tab !== 'all' ? <input type="hidden" name="tab" value={tab} /> : null}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="list-q">Buscar</Label>
        <Input id="list-q" name="q" type="search" defaultValue={q} placeholder="Número o cliente" autoComplete="off" />
      </div>
      <DateField id="list-desde" name="desde" label="Desde" defaultValue={desde} />
      <DateField id="list-hasta" name="hasta" label="Hasta" defaultValue={hasta} />
      <div className="flex flex-col gap-1.5">
        <Label>Cliente</Label>
        <CustomerFilter initial={customer} />
      </div>
      <div className="flex gap-2">
        <button type="submit" className="inline-flex h-9 items-center rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover">
          Aplicar
        </button>
      </div>
    </form>
  )
}
