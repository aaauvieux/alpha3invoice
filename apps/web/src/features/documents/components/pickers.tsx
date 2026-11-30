'use client'

import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { inputClass } from '@/components/ui/field'
import { formatCurrency } from '@/lib/format'
import { searchCustomers, searchProducts, type CustomerHit, type ProductHit } from '../actions'

const SEARCH_DELAY_MS = 250

// Búsqueda con retraso. La llamada se programa desde el manejador del evento, no desde un efecto.
function useDelayedSearch<T>(search: (term: string) => Promise<T[]>) {
  const [results, setResults] = useState<T[]>([])
  const [busy, setBusy] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  function run(term: string) {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      setBusy(true)
      search(term)
        .then((rows) => setResults(rows))
        .catch(() => setResults([]))
        .finally(() => setBusy(false))
    }, SEARCH_DELAY_MS)
  }

  return { results, busy, run, setResults }
}

export function CustomerPicker({
  selected,
  onSelect,
  error,
}: {
  selected: CustomerHit | null
  onSelect: (customer: CustomerHit | null) => void
  error?: string
}) {
  const search = useDelayedSearch(searchCustomers)
  const [query, setQuery] = useState('')

  if (selected) {
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="truncate text-sm font-medium text-zinc-900">{selected.legal_name}</p>
          {selected.nif ? (
            <p className="text-sm text-zinc-500">NIF {selected.nif}</p>
          ) : (
            <p className="text-sm text-amber-700">
              Sin NIF: no podrás emitir una factura completa (F1) a este cliente.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => onSelect(null)}
          className="inline-flex items-center gap-1.5 self-start rounded-lg px-2.5 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100 sm:self-auto"
        >
          <X className="size-4" aria-hidden />
          Cambiar
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            search.run(event.target.value)
          }}
          placeholder="Buscar cliente por nombre o NIF"
          aria-label="Buscar cliente"
          aria-invalid={Boolean(error)}
          className={`${inputClass} pl-9`}
          autoComplete="off"
        />
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {query.trim() && search.results.length > 0 ? (
        <ul className="max-h-60 divide-y divide-zinc-100 overflow-y-auto rounded-lg border border-zinc-200 bg-white">
          {search.results.map((customer) => (
            <li key={customer.id}>
              <button
                type="button"
                onClick={() => {
                  onSelect(customer)
                  setQuery('')
                  search.setResults([])
                }}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-zinc-50"
              >
                <span className="truncate font-medium text-zinc-900">{customer.legal_name}</span>
                <span className="shrink-0 text-zinc-500">{customer.nif ?? 'Sin NIF'}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : query.trim() && !search.busy ? (
        <p className="text-sm text-zinc-500">No hay clientes activos con ese nombre o NIF.</p>
      ) : null}
    </div>
  )
}

export function ProductPicker({ onPick }: { onPick: (product: ProductHit) => void }) {
  const search = useDelayedSearch(searchProducts)
  const [query, setQuery] = useState('')

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            search.run(event.target.value)
          }}
          placeholder="Añadir desde el catálogo: nombre o SKU"
          aria-label="Buscar producto"
          className={`${inputClass} pl-9`}
          autoComplete="off"
        />
      </div>
      {query.trim() && search.results.length > 0 ? (
        <ul className="max-h-60 divide-y divide-zinc-100 overflow-y-auto rounded-lg border border-zinc-200 bg-white">
          {search.results.map((product) => (
            <li key={product.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(product)
                  setQuery('')
                  search.setResults([])
                }}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-zinc-50"
              >
                <span className="truncate font-medium text-zinc-900">{product.name}</span>
                <span className="shrink-0 tabular-nums text-zinc-500">
                  {formatCurrency(product.unit_price)} · {product.vat_rate} %
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
