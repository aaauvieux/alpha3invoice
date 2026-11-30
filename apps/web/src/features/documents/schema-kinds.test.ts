import { describe, expect, it } from 'vitest'
import { parseDraft } from './schema'

function line(over: Record<string, string> = {}) {
  return {
    id: null,
    product_id: null,
    description: 'Servicio',
    quantity: '2',
    unit_price: '100',
    discount_pct: '0',
    vat_rate: '21',
    surcharge_rate: '0',
    ...over,
  }
}

function draft(over: Record<string, unknown> = {}) {
  return {
    id: null,
    customer_id: null,
    invoice_type: 'F1',
    operation_date: null,
    due_date: null,
    discount_pct: '0',
    irpf_rate: '0',
    notes: '',
    lines: [line()],
    ...over,
  }
}

describe('cantidades según el tipo de documento', () => {
  it('una rectificativa admite cantidades negativas', () => {
    const result = parseDraft(draft({ invoice_type: 'R1', rectification_reason: 'Devolución', lines: [line({ quantity: '-2' })] }), 'credit_note')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.lines[0]?.quantity).toBe(-2)
  })

  it('una factura no admite cantidades negativas', () => {
    const result = parseDraft(draft({ lines: [line({ quantity: '-2' })] }), 'invoice')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors).toHaveProperty('lines.0.quantity')
  })

  it('cantidad 0 sólo vale en línea de encabezado (precio 0)', () => {
    const heading = parseDraft(draft({ lines: [line({ quantity: '0', unit_price: '0', description: 'Albarán A2026-0001 del 03/03/2026' })] }), 'invoice')
    expect(heading.ok).toBe(true)
    const bad = parseDraft(draft({ lines: [line({ quantity: '0', unit_price: '100' })] }), 'invoice')
    expect(bad.ok).toBe(false)
  })

  it('el precio nunca es negativo, ni en rectificativas', () => {
    const result = parseDraft(draft({ invoice_type: 'R2', rectification_reason: 'x', lines: [line({ unit_price: '-5' })] }), 'credit_note')
    expect(result.ok).toBe(false)
  })
})

describe('motivo y tipo de factura', () => {
  it('la rectificativa exige motivo', () => {
    const result = parseDraft(draft({ invoice_type: 'R1', rectification_reason: '   ' }), 'credit_note')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors).toHaveProperty('rectification_reason')
  })

  it('una rectificativa no acepta F1/F2 ni una factura acepta R-códigos', () => {
    expect(parseDraft(draft({ invoice_type: 'F1' }), 'credit_note').ok).toBe(false)
    expect(parseDraft(draft({ invoice_type: 'R1' }), 'invoice').ok).toBe(false)
  })

  it('presupuestos y albaranes llevan tipo de factura nulo', () => {
    expect(parseDraft(draft({ invoice_type: null }), 'quote').ok).toBe(true)
    expect(parseDraft(draft({ invoice_type: 'F1' }), 'quote').ok).toBe(false)
  })

  it('el motivo se guarda sin espacios sobrantes', () => {
    const result = parseDraft(draft({ invoice_type: 'R4', rectification_reason: '  Error en precio  ' }), 'credit_note')
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data.rectification_reason).toBe('Error en precio')
  })
})
