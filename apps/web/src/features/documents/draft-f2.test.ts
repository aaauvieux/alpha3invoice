import { describe, expect, it } from 'vitest'
import { parseDraft } from './schema'

// Borrador mínimo válido; sólo cambian el tipo y el cliente.
function draft(overrides: Record<string, unknown> = {}) {
  return {
    id: null,
    customer_id: null,
    invoice_type: 'F2',
    operation_date: null,
    due_date: null,
    discount_pct: '0',
    irpf_rate: '0',
    notes: '',
    lines: [
      {
        id: null,
        product_id: null,
        description: 'Café',
        quantity: '1',
        unit_price: '10',
        discount_pct: '0',
        vat_rate: '10',
        surcharge_rate: '0',
      },
    ],
    ...overrides,
  }
}

describe('borrador F2 sin cliente', () => {
  it('se puede guardar como borrador sin cliente', () => {
    const result = parseDraft(draft())
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.customer_id).toBeNull()
  })

  it('un borrador F1 sin cliente también se guarda (la emisión lo bloquea)', () => {
    const result = parseDraft(draft({ invoice_type: 'F1' }))
    expect(result.ok).toBe(true)
  })

  it('rechaza un tipo de factura que no existe', () => {
    expect(parseDraft(draft({ invoice_type: 'F9' })).ok).toBe(false)
  })
})
