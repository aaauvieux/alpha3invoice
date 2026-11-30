import { describe, expect, it } from 'vitest'
import { parseDateLoose, parseExtraction, parseJsonText, parseMoney } from './extraction'

describe('parseMoney', () => {
  it('formato español, internacional y símbolos', () => {
    expect(parseMoney('1.234,56 €')).toBe(1234.56)
    expect(parseMoney('1,234.56')).toBe(1234.56)
    expect(parseMoney('12,5')).toBe(12.5)
    expect(parseMoney('21%')).toBe(21)
    expect(parseMoney('1.234')).toBe(1234)
    expect(parseMoney('12.5')).toBe(12.5)
    expect(parseMoney('EUR 99')).toBe(99)
  })

  it('negativos y paréntesis', () => {
    expect(parseMoney('-3')).toBe(-3)
    expect(parseMoney('(12,00)')).toBe(-12)
  })

  it('números y entradas no numéricas', () => {
    expect(parseMoney(7)).toBe(7)
    expect(parseMoney(Number.NaN)).toBeNull()
    expect(parseMoney('')).toBeNull()
    expect(parseMoney('n/a')).toBeNull()
    expect(parseMoney(null)).toBeNull()
    expect(parseMoney({})).toBeNull()
  })
})

describe('parseDateLoose', () => {
  it('ISO y formatos españoles; fechas imposibles fuera', () => {
    expect(parseDateLoose('2026-03-09')).toBe('2026-03-09')
    expect(parseDateLoose('9/3/2026')).toBe('2026-03-09')
    expect(parseDateLoose('09.03.2026')).toBe('2026-03-09')
    expect(parseDateLoose('31/02/2026')).toBeNull()
    expect(parseDateLoose('ayer')).toBeNull()
    expect(parseDateLoose(null)).toBeNull()
  })
})

describe('parseExtraction', () => {
  it('normaliza una respuesta completa', () => {
    const e = parseExtraction({
      supplier: { legal_name: ' Papelería Levante SL ', nif: 'B12345678', city: 'Valencia' },
      invoice_number: 'F-2026/001',
      issue_date: '09/03/2026',
      currency: 'eur',
      tax_lines: [{ vat_rate: '21%', base: '100,00', vat_amount: '21,00', surcharge_rate: 0, surcharge_amount: 0 }],
      irpf_rate: 0,
      total: '121,00 €',
      suggested_category: 'Material de oficina',
      confidence: { total: 0.95, invoice_number: 0.4 },
    })
    expect(e.supplier.legalName).toBe('Papelería Levante SL')
    expect(e.issueDate).toBe('2026-03-09')
    expect(e.currency).toBe('EUR')
    expect(e.taxLines[0]).toEqual({ vatRate: 21, base: 100, vatAmount: 21, surchargeRate: 0, surchargeAmount: 0 })
    expect(e.total).toBe(121)
    expect(e.confidence.total).toBe(0.95)
    expect(e.confidence.invoiceNumber).toBe(0.4)
    expect(e.confidence.issueDate).toBeNull()
  })

  it('campos que faltan quedan en null sin lanzar', () => {
    const e = parseExtraction({})
    expect(e.invoiceNumber).toBeNull()
    expect(e.total).toBeNull()
    expect(e.taxLines).toEqual([])
    expect(e.isSimplified).toBe(false)
  })

  it('entradas de tipo incorrecto no rompen el parseo', () => {
    const e = parseExtraction({ supplier: 'desconocido', tax_lines: 'no es lista', total: [], confidence: null })
    expect(e.supplier.legalName).toBeNull()
    expect(e.taxLines).toEqual([])
    expect(e.total).toBeNull()
  })

  it('confianza fuera de 0–1 se acota', () => {
    const e = parseExtraction({ confidence: { total: 3, supplier: -1 } })
    expect(e.confidence.total).toBe(1)
    expect(e.confidence.supplier).toBe(0)
  })

  it('texto JSON inválido devuelve null', () => {
    expect(parseJsonText('{"total": 1')).toBeNull()
    expect(parseJsonText('{"total": 1}')).toEqual({ total: 1 })
  })
})
