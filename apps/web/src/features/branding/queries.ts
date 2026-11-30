import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { resolveTemplate, type DocType, type ResolvedTemplate, type TemplateRow, type TenantBrand } from './template'

export type TenantBranding = {
  rows: TemplateRow[]
  brand: TenantBrand
  logoPath: string | null
  defaultVatRate: number
  simplifiedLimit: number
  deliveryNoteValued: boolean
  defaultPaymentTermsDays: number
}

// Plantillas y datos visuales del tenant. RLS limita las filas a su empresa.
export async function loadTenantBranding(tenantId: string): Promise<TenantBranding> {
  const supabase = await createClient()
  const [templates, tenant] = await Promise.all([
    supabase
      .from('document_templates')
      .select('doc_type, background_path, margin_top_mm, margin_bottom_mm, margin_left_mm, margin_right_mm, accent_color, footer_text, show_logo')
      .eq('tenant_id', tenantId),
    supabase
      .from('tenants')
      .select('brand_color, document_footer, logo_path, default_vat_rate, simplified_invoice_limit, delivery_note_valued, default_payment_terms_days')
      .eq('id', tenantId)
      .single(),
  ])
  if (templates.error) throw new Error(`No se pudieron cargar las plantillas: ${templates.error.message}`)
  if (tenant.error) throw new Error(`No se pudo cargar la empresa: ${tenant.error.message}`)

  return {
    rows: (templates.data ?? []).map((row) => ({
      doc_type: row.doc_type,
      background_path: row.background_path,
      margin_top_mm: Number(row.margin_top_mm),
      margin_bottom_mm: Number(row.margin_bottom_mm),
      margin_left_mm: Number(row.margin_left_mm),
      margin_right_mm: Number(row.margin_right_mm),
      accent_color: row.accent_color,
      footer_text: row.footer_text,
      show_logo: row.show_logo,
    })),
    brand: { brand_color: tenant.data.brand_color, document_footer: tenant.data.document_footer },
    logoPath: tenant.data.logo_path,
    defaultVatRate: Number(tenant.data.default_vat_rate),
    simplifiedLimit: Number(tenant.data.simplified_invoice_limit),
    deliveryNoteValued: tenant.data.delivery_note_valued === true,
    defaultPaymentTermsDays: Number(tenant.data.default_payment_terms_days),
  }
}

export async function resolveTenantTemplate(tenantId: string, docType: DocType): Promise<ResolvedTemplate> {
  const branding = await loadTenantBranding(tenantId)
  return resolveTemplate(docType, branding.rows, branding.brand)
}

export async function getTenantDefaultVatRate(tenantId: string): Promise<number> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('tenants').select('default_vat_rate').eq('id', tenantId).single()
  if (error) throw new Error(`No se pudo cargar el IVA por defecto: ${error.message}`)
  return Number(data.default_vat_rate)
}
