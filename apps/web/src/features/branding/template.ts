// Resolución de plantillas de documento por empresa. Puro: sin acceso a BD.
//
// Orden para un documento:
//   1. plantilla de su tipo (fila de document_templates)
//   2. rectificativa (credit_note) sin fila propia -> plantilla de factura (invoice)
//   3. valores por defecto (sin fondo, márgenes 20/20/15/15 mm)
// Color de acento: plantilla -> tenant.brand_color -> pizarra neutra.
// Pie: plantilla.footer_text -> tenant.document_footer.

import { mmToPt } from './geometry'

export const DOC_TYPES = ['invoice', 'credit_note', 'quote', 'delivery_note', 'receipt'] as const
export type DocType = (typeof DOC_TYPES)[number]

export const DEFAULT_MARGINS_MM = { top: 20, bottom: 20, left: 15, right: 15 } as const
export const NEUTRAL_ACCENT = '#1f2937'
const HEX = /^#[0-9a-fA-F]{6}$/

export type TemplateRow = {
  doc_type: string
  background_path: string | null
  margin_top_mm: number
  margin_bottom_mm: number
  margin_left_mm: number
  margin_right_mm: number
  accent_color: string | null
  footer_text: string | null
  show_logo: boolean
}

export type TenantBrand = {
  brand_color: string | null
  document_footer: string | null
}

export type ResolvedTemplate = {
  // De qué plantilla procede el diseño: la propia, la de factura (rectificativa) o los valores por defecto.
  source: 'own' | 'invoice' | 'default'
  backgroundPath: string | null
  marginsPt: { top: number; bottom: number; left: number; right: number }
  marginsMm: { top: number; bottom: number; left: number; right: number }
  accentColor: string
  footerText: string | null
  showLogo: boolean
}

export function isHexColor(value: string | null | undefined): value is string {
  return typeof value === 'string' && HEX.test(value)
}

// Color cuando la plantilla no tiene uno propio: color de marca del tenant o neutro.
export function accentFallback(tenant: TenantBrand): string {
  return isHexColor(tenant.brand_color) ? tenant.brand_color : NEUTRAL_ACCENT
}

// Pie cuando la plantilla no tiene uno propio: pie general del tenant.
export function footerFallback(tenant: TenantBrand): string | null {
  const footer = tenant.document_footer?.trim()
  return footer ? footer : null
}

export function resolveTemplate(docType: DocType, rows: TemplateRow[], tenant: TenantBrand): ResolvedTemplate {
  const own = rows.find((row) => row.doc_type === docType)
  const invoice = docType === 'credit_note' ? rows.find((row) => row.doc_type === 'invoice') : undefined
  const chosen = own ?? invoice ?? null
  const source: ResolvedTemplate['source'] = own ? 'own' : invoice ? 'invoice' : 'default'

  const marginsMm = chosen
    ? {
        top: chosen.margin_top_mm,
        bottom: chosen.margin_bottom_mm,
        left: chosen.margin_left_mm,
        right: chosen.margin_right_mm,
      }
    : { ...DEFAULT_MARGINS_MM }

  const accent = chosen?.accent_color
  const accentColor = isHexColor(accent) ? accent : accentFallback(tenant)

  const footerFromTemplate = chosen?.footer_text?.trim() ? chosen.footer_text.trim() : null
  const footerText = footerFromTemplate ?? footerFallback(tenant)

  return {
    source,
    backgroundPath: chosen?.background_path ?? null,
    marginsMm,
    marginsPt: {
      top: mmToPt(marginsMm.top),
      bottom: mmToPt(marginsMm.bottom),
      left: mmToPt(marginsMm.left),
      right: mmToPt(marginsMm.right),
    },
    accentColor,
    footerText,
    showLogo: chosen ? chosen.show_logo : true,
  }
}

// Mezcla un color con blanco. amount 0 = blanco, 1 = color original. Para fondos de cabecera.
export function tint(hex: string, amount: number): string {
  if (!isHexColor(hex)) return hex
  const clamp = Math.min(1, Math.max(0, amount))
  const channel = (offset: number) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16)
    return Math.round(255 - (255 - value) * clamp)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(1)}${channel(3)}${channel(5)}`
}
