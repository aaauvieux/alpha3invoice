import { describe, expect, it } from 'vitest'
import { parseMm, parseVatRate, templateSettingsSchema, isDocType } from './schema'

const valid = {
  doc_type: 'invoice',
  margin_top_mm: '20',
  margin_bottom_mm: '20',
  margin_left_mm: '15',
  margin_right_mm: '15',
  accent_color: '#1f2937',
  footer_text: 'Pie de página',
  show_logo: true,
}

describe('parseMm', () => {
  it('acepta enteros y decimales con coma o punto', () => {
    expect(parseMm('20')).toBe(20)
    expect(parseMm('12,5')).toBe(12.5)
    expect(parseMm('12.25')).toBe(12.25)
    expect(parseMm(' 0 ')).toBe(0)
    expect(parseMm('50')).toBe(50)
  })

  it('rechaza fuera de rango y formatos no numéricos', () => {
    expect(parseMm('51')).toBeNull()
    expect(parseMm('-1')).toBeNull()
    expect(parseMm('100')).toBeNull()
    expect(parseMm('1,234')).toBeNull()
    expect(parseMm('abc')).toBeNull()
    expect(parseMm('')).toBeNull()
  })
})

describe('templateSettingsSchema', () => {
  it('acepta una configuración válida y convierte los márgenes a número', () => {
    const result = templateSettingsSchema.safeParse({ ...valid, margin_top_mm: '12,5' })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.margin_top_mm).toBe(12.5)
      expect(result.data.accent_color).toBe('#1f2937')
      expect(result.data.footer_text).toBe('Pie de página')
    }
  })

  it('rechaza márgenes fuera de 0–50 mm', () => {
    const result = templateSettingsSchema.safeParse({ ...valid, margin_left_mm: '51' })
    expect(result.success).toBe(false)
  })

  it('valida el color: vacío = sin color propio, otro formato = error', () => {
    expect(templateSettingsSchema.safeParse({ ...valid, accent_color: '' }).success).toBe(true)
    const empty = templateSettingsSchema.parse({ ...valid, accent_color: '' })
    expect(empty.accent_color).toBeNull()
    expect(templateSettingsSchema.safeParse({ ...valid, accent_color: 'red' }).success).toBe(false)
    expect(templateSettingsSchema.safeParse({ ...valid, accent_color: '#fff' }).success).toBe(false)
  })

  it('limita el pie a 500 caracteres y guarda vacío como null', () => {
    expect(templateSettingsSchema.safeParse({ ...valid, footer_text: 'a'.repeat(500) }).success).toBe(true)
    expect(templateSettingsSchema.safeParse({ ...valid, footer_text: 'a'.repeat(501) }).success).toBe(false)
    expect(templateSettingsSchema.parse({ ...valid, footer_text: '   ' }).footer_text).toBeNull()
  })

  it('rechaza un tipo de documento desconocido', () => {
    expect(templateSettingsSchema.safeParse({ ...valid, doc_type: 'ticket' }).success).toBe(false)
    expect(isDocType('invoice')).toBe(true)
    expect(isDocType('ticket')).toBe(false)
  })
})

describe('parseVatRate', () => {
  it('acepta tipos de IVA habituales', () => {
    expect(parseVatRate('21')).toBe(21)
    expect(parseVatRate('10')).toBe(10)
    expect(parseVatRate('4,5')).toBe(4.5)
    expect(parseVatRate('0')).toBe(0)
  })

  it('rechaza valores no válidos', () => {
    expect(parseVatRate('')).toBeNull()
    expect(parseVatRate('-21')).toBeNull()
    expect(parseVatRate('101')).toBeNull()
    expect(parseVatRate('21%')).toBeNull()
  })
})
