import { describe, expect, it } from 'vitest'
import { buildCreditNoteDraft, buildInvoiceFromDeliveryNotes, buildInvoiceFromQuote, deliveryGroupProblem, type SourceHeader, type SourceLine } from './drafts'
import { deliveryHeadingText, isHeadingLine } from './heading'

const source: SourceHeader = {
  id: 'inv-1',
  full_number: 'F2026-0001',
  issue_date: '2026-03-03',
  invoice_type: 'F1',
  customer_id: 'cus-1',
  discount_pct: 5,
  irpf_rate: 15,
  notes: 'Gracias',
  project_id: 'pro-1',
}

const lines: SourceLine[] = [
  { product_id: 'p1', description: 'Consultoría', quantity: 2, unit_price: 100, discount_pct: 0, vat_rate: 21, surcharge_rate: 0 },
  { product_id: null, description: 'Formación', quantity: 1, unit_price: 50, discount_pct: 10, vat_rate: 10, surcharge_rate: 0 },
]

describe('rectificativa completa y parcial', () => {
  it('niega todas las cantidades y enlaza la original', () => {
    const draft = buildCreditNoteDraft({ source, lines, chosen: 'R2', reason: '  Devolución total  ' })
    expect(draft.lines.map((l) => l.quantity)).toEqual([-2, -1])
    expect(draft.lines.map((l) => l.unit_price)).toEqual([100, 50])
    expect(draft.header.rectified_document_id).toBe('inv-1')
    expect(draft.header.rectification_reason).toBe('Devolución total')
    expect(draft.header.rectification_type).toBe('I')
    expect(draft.header.invoice_type).toBe('R2')
  })

  it('mantiene cliente, descuento, IRPF y proyecto', () => {
    const draft = buildCreditNoteDraft({ source, lines, chosen: 'R1', reason: 'x' })
    expect(draft.header.customer_id).toBe('cus-1')
    expect(draft.header.discount_pct).toBe(5)
    expect(draft.header.irpf_rate).toBe(15)
    expect(draft.header.project_id).toBe('pro-1')
  })

  it('una original F2 obtiene R5 sin importar la elección', () => {
    const simplified = { ...source, invoice_type: 'F2', customer_id: null }
    const draft = buildCreditNoteDraft({ source: simplified, lines, chosen: 'R1', reason: 'x' })
    expect(draft.header.invoice_type).toBe('R5')
    expect(draft.header.customer_id).toBeNull()
  })

  it('una cantidad ya negativa no se invierte dos veces', () => {
    const first = lines[0]
    if (!first) throw new Error('falta la línea de prueba')
    const draft = buildCreditNoteDraft({ source, lines: [{ ...first, quantity: -3 }], chosen: 'R4', reason: 'x' })
    expect(draft.lines[0]?.quantity).toBe(-3)
  })
})

describe('presupuesto a factura', () => {
  it('copia líneas, cliente y cabecera como factura F1', () => {
    const quote: SourceHeader = { ...source, invoice_type: null, full_number: 'P2026-0001' }
    const draft = buildInvoiceFromQuote({ source: quote, lines })
    expect(draft.header.invoice_type).toBe('F1')
    expect(draft.header.customer_id).toBe('cus-1')
    expect(draft.header.rectified_document_id).toBeNull()
    expect(draft.lines).toEqual(lines)
  })
})

describe('albaranes a factura', () => {
  it('inserta una línea de encabezado en negrita antes de cada albarán', () => {
    const first = lines[0]
    const second = lines[1]
    if (!first || !second) throw new Error('faltan líneas de prueba')
    const notes = [
      { source: { ...source, id: 'a1', full_number: 'A2026-0001', issue_date: '2026-03-03' }, lines: [first] },
      { source: { ...source, id: 'a2', full_number: 'A2026-0002', issue_date: '2026-03-10' }, lines: [second] },
    ]
    const draft = buildInvoiceFromDeliveryNotes({ notes })
    expect(draft.lines).toHaveLength(4)
    expect(draft.lines[0]?.description).toBe('Albarán A2026-0001 del 03/03/2026')
    const header0 = draft.lines[0]
    if (!header0) throw new Error('falta el encabezado')
    expect(isHeadingLine(header0)).toBe(true)
    expect(draft.lines[1]).toEqual(first)
    expect(draft.lines[2]?.description).toBe('Albarán A2026-0002 del 10/03/2026')
  })

  it('el texto del encabezado usa la fecha de emisión del albarán', () => {
    expect(deliveryHeadingText('A2026-0009', '2026-12-01')).toBe('Albarán A2026-0009 del 01/12/2026')
  })

  it('no permite mezclar clientes ni albaranes facturados o borradores', () => {
    expect(deliveryGroupProblem([])).not.toBeNull()
    expect(deliveryGroupProblem([{ customer_id: 'a', invoiced: false, status: 'issued' }, { customer_id: 'b', invoiced: false, status: 'issued' }])).toMatch(/mismo cliente/)
    expect(deliveryGroupProblem([{ customer_id: 'a', invoiced: true, status: 'issued' }])).toMatch(/ya está facturado/)
    expect(deliveryGroupProblem([{ customer_id: 'a', invoiced: false, status: 'draft' }])).toMatch(/borradores/)
    expect(deliveryGroupProblem([{ customer_id: 'a', invoiced: false, status: 'issued' }, { customer_id: 'a', invoiced: false, status: 'issued' }])).toBeNull()
  })
})
