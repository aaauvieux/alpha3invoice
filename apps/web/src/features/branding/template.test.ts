import { describe, expect, it } from 'vitest'
import {
  DEFAULT_MARGINS_MM,
  NEUTRAL_ACCENT,
  isHexColor,
  resolveTemplate,
  tint,
  type TemplateRow,
  type TenantBrand,
} from './template'

const TENANT_EMPTY: TenantBrand = { brand_color: null, document_footer: null }

function row(overrides: Partial<TemplateRow> & Pick<TemplateRow, 'doc_type'>): TemplateRow {
  return {
    background_path: null,
    margin_top_mm: 25,
    margin_bottom_mm: 25,
    margin_left_mm: 18,
    margin_right_mm: 18,
    accent_color: null,
    footer_text: null,
    show_logo: true,
    ...overrides,
  }
}

describe('resolveTemplate: origen del diseño', () => {
  it('usa la plantilla propia del tipo cuando existe', () => {
    const resolved = resolveTemplate('invoice', [row({ doc_type: 'invoice', margin_top_mm: 30 })], TENANT_EMPTY)
    expect(resolved.source).toBe('own')
    expect(resolved.marginsMm.top).toBe(30)
  })

  it('una rectificativa sin plantilla propia hereda la de factura', () => {
    const resolved = resolveTemplate(
      'credit_note',
      [row({ doc_type: 'invoice', background_path: 't/branding/invoice-background-1.jpg' })],
      TENANT_EMPTY,
    )
    expect(resolved.source).toBe('invoice')
    expect(resolved.backgroundPath).toBe('t/branding/invoice-background-1.jpg')
  })

  it('una rectificativa con plantilla propia no hereda la de factura', () => {
    const resolved = resolveTemplate(
      'credit_note',
      [row({ doc_type: 'invoice', background_path: 'a.jpg' }), row({ doc_type: 'credit_note', background_path: null })],
      TENANT_EMPTY,
    )
    expect(resolved.source).toBe('own')
    expect(resolved.backgroundPath).toBeNull()
  })

  it('un presupuesto sin plantilla no hereda la de factura', () => {
    const resolved = resolveTemplate('quote', [row({ doc_type: 'invoice' })], TENANT_EMPTY)
    expect(resolved.source).toBe('default')
    expect(resolved.backgroundPath).toBeNull()
  })

  it('sin ninguna fila usa los valores por defecto', () => {
    const resolved = resolveTemplate('receipt', [], TENANT_EMPTY)
    expect(resolved.source).toBe('default')
    expect(resolved.marginsMm).toEqual(DEFAULT_MARGINS_MM)
    expect(resolved.showLogo).toBe(true)
    expect(resolved.footerText).toBeNull()
  })
})

describe('resolveTemplate: márgenes', () => {
  it('convierte los márgenes a puntos', () => {
    const resolved = resolveTemplate('invoice', [row({ doc_type: 'invoice', margin_top_mm: 20 })], TENANT_EMPTY)
    expect(resolved.marginsPt.top).toBeCloseTo(56.69, 2)
    expect(resolved.marginsPt.left).toBeCloseTo(row({ doc_type: 'invoice' }).margin_left_mm * 2.83465, 5)
  })
})

describe('resolveTemplate: color de acento', () => {
  it('prioriza el color de la plantilla', () => {
    const resolved = resolveTemplate(
      'invoice',
      [row({ doc_type: 'invoice', accent_color: '#112233' })],
      { brand_color: '#445566', document_footer: null },
    )
    expect(resolved.accentColor).toBe('#112233')
  })

  it('cae al color de marca del tenant si la plantilla no tiene color', () => {
    const resolved = resolveTemplate('invoice', [row({ doc_type: 'invoice' })], { brand_color: '#445566', document_footer: null })
    expect(resolved.accentColor).toBe('#445566')
  })

  it('cae al neutro si no hay color válido', () => {
    const resolved = resolveTemplate('invoice', [row({ doc_type: 'invoice', accent_color: 'rojo' })], {
      brand_color: 'azul',
      document_footer: null,
    })
    expect(resolved.accentColor).toBe(NEUTRAL_ACCENT)
  })
})

describe('resolveTemplate: pie y logo', () => {
  it('usa el pie de la plantilla y, si no tiene, el del tenant', () => {
    const own = resolveTemplate(
      'invoice',
      [row({ doc_type: 'invoice', footer_text: '  Pie propio  ' })],
      { brand_color: null, document_footer: 'Pie tenant' },
    )
    expect(own.footerText).toBe('Pie propio')

    const fallback = resolveTemplate('invoice', [row({ doc_type: 'invoice', footer_text: '   ' })], {
      brand_color: null,
      document_footer: 'Pie tenant',
    })
    expect(fallback.footerText).toBe('Pie tenant')
  })

  it('respeta show_logo de la plantilla y por defecto muestra el logo', () => {
    expect(resolveTemplate('invoice', [row({ doc_type: 'invoice', show_logo: false })], TENANT_EMPTY).showLogo).toBe(false)
    expect(resolveTemplate('invoice', [], TENANT_EMPTY).showLogo).toBe(true)
  })
})

describe('isHexColor y tint', () => {
  it('valida colores hexadecimales de 6 dígitos', () => {
    expect(isHexColor('#1f2937')).toBe(true)
    expect(isHexColor('#ABCDEF')).toBe(true)
    expect(isHexColor('#fff')).toBe(false)
    expect(isHexColor('1f2937')).toBe(false)
    expect(isHexColor(null)).toBe(false)
  })

  it('mezcla con blanco según la cantidad', () => {
    expect(tint('#000000', 0)).toBe('#ffffff')
    expect(tint('#000000', 1)).toBe('#000000')
    expect(tint('#ff0000', 0.5)).toBe('#ff8080')
  })

  it('devuelve el valor original si no es hex válido', () => {
    expect(tint('rojo', 0.5)).toBe('rojo')
  })
})
