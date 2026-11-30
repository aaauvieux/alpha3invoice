'use client'

import { useState } from 'react'
import { CustomerPicker } from './pickers'
import type { CustomerHit } from '../actions'

// Filtro de cliente para formularios GET: buscador de clientes y campo oculto "cliente" con su id (vacío = todos).
export function CustomerFilter({ initial, name = 'cliente' }: { initial: CustomerHit | null; name?: string }) {
  const [selected, setSelected] = useState<CustomerHit | null>(initial)
  return (
    <div className="min-w-0">
      <CustomerPicker selected={selected} onSelect={setSelected} />
      <input type="hidden" name={name} value={selected?.id ?? ''} />
    </div>
  )
}
