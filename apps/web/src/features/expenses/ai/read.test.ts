import { describe, expect, it, vi } from 'vitest'
import { readExpenseDocument } from './read'
import { geminiStatusMessage, type GeminiFetch } from './gemini'

const config = { apiKey: 'test-key', models: ['gemini-test'], thinkingLevel: 'low' as const }
const file = { mimeType: 'application/pdf', bytes: new Uint8Array([1, 2, 3]) }
const categories = [
  { id: 'cat-1', name: 'Material de oficina' },
  { id: 'cat-2', name: 'Suministros' },
]
const suppliers = [
  { id: 'sup-1', nif: 'A58818501' },
  { id: 'sup-2', nif: null },
]

function reply(json: unknown): GeminiFetch {
  return vi.fn<GeminiFetch>(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] } }] }), { status: 200 }))
}

const goodInvoice = {
  supplier: { legal_name: 'Papelería Levante SL', nif: 'A-5881.8501' },
  invoice_number: 'F-2026/001',
  issue_date: '2026-03-09',
  currency: 'EUR',
  tax_lines: [{ vat_rate: 21, base: 100, vat_amount: 21, surcharge_rate: 0, surcharge_amount: 0 }],
  total: 121,
  suggested_category: 'material de oficina',
  confidence: { total: 0.95, invoice_number: 0.9, issue_date: 0.9, supplier: 0.9, tax_lines: 0.9 },
}

describe('readExpenseDocument', () => {
  it('lee la factura, casa el proveedor por NIF y la categoría por nombre', async () => {
    const result = await readExpenseDocument({ config, file, categories, suppliers, fetchImpl: reply(goodInvoice) })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.supplierId).toBe('sup-1')
    expect(result.categoryId).toBe('cat-1')
    expect(result.extraction.invoiceNumber).toBe('F-2026/001')
    expect(result.warnings).toEqual([])
  })

  it('sin proveedor ni categoría coincidentes, quedan a null (nunca se crea nada)', async () => {
    const result = await readExpenseDocument({
      config,
      file,
      categories,
      suppliers,
      fetchImpl: reply({ ...goodInvoice, supplier: { legal_name: 'Nuevo SL', nif: 'B12345679' }, suggested_category: 'Otra' }),
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.supplierId).toBeNull()
    expect(result.categoryId).toBeNull()
    expect(result.warnings.some((w) => w.includes('NIF'))).toBe(true)
  })

  it('devuelve las incidencias de coherencia (total que no cuadra)', async () => {
    const result = await readExpenseDocument({ config, file, categories, suppliers, fetchImpl: reply({ ...goodInvoice, total: 130 }) })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.warnings.some((w) => w.includes('no cuadra'))).toBe(true)
    expect(result.fields).toContain('total')
  })

  it('respuesta sin ningún dato útil se considera fallo', async () => {
    const result = await readExpenseDocument({ config, file, categories, suppliers, fetchImpl: reply({}) })
    expect(result).toEqual({ ok: false, error: 'No se ha podido leer la factura. Revisa los datos a mano.' })
  })

  it('error del servicio: mensaje en español y sin lanzar', async () => {
    const fetchImpl = vi.fn<GeminiFetch>(async () => new Response('', { status: 400 }))
    const result = await readExpenseDocument({ config, file, categories, suppliers, fetchImpl })
    expect(result).toEqual({ ok: false, error: geminiStatusMessage(400) })
  })
})
