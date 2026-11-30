import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { resolveTenantTemplate } from '../../branding/queries'
import type { ResolvedTemplate } from '../../branding/template'
import { getInvoice, getInvoiceBreakdown, getInvoiceLines } from '../queries'
import { DOCUMENTS_BUCKET, loadBackgroundImage, loadBackgroundOrWarn, loadLogo } from './logo'
import { buildInvoicePdfModel, type InvoicePdfModel, type PdfTenantInput } from './model'
import { renderInvoicePdf, type InvoiceRenderAssets } from './render'
import { SAMPLE_BREAKDOWN, SAMPLE_LINES, sampleDocument } from './preview-sample'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'

export const SIGNED_URL_SECONDS = 60

// Ruta de Storage: <tenant_id>/invoices/<año>/<número>.pdf
export function invoicePdfPath(tenantId: string, issueYear: number, fullNumber: string): string {
  const safeNumber = fullNumber.replace(/[/\\]/g, '-')
  return `${tenantId}/invoices/${issueYear}/${safeNumber}.pdf`
}

type TenantRecord = PdfTenantInput & { logo_path: string | null }

async function loadTenant(tenantId: string): Promise<TenantRecord> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tenants')
    .select('legal_name, nif, address_line, postal_code, city, province, country, email, phone, document_footer, brand_color, logo_path')
    .eq('id', tenantId)
    .single()
  if (error) throw new Error(`No se pudo cargar la empresa: ${error.message}`)
  return data
}

// Logo y fondo según la plantilla. Ambos son opcionales: si el fondo falla, el PDF sale sin fondo
// y queda un aviso en el servidor (sin URL ni datos personales).
async function loadAssets(
  supabase: SupabaseClient<Database, 'app'>,
  template: ResolvedTemplate,
  tenant: TenantRecord
): Promise<InvoiceRenderAssets> {
  const [logo, background] = await Promise.all([
    template.showLogo ? loadLogo(supabase, tenant.logo_path) : Promise.resolve(null),
    template.backgroundPath
      ? loadBackgroundOrWarn(template.backgroundPath, (path) => loadBackgroundImage(supabase, path))
      : Promise.resolve(null),
  ])
  return { logo, background }
}

// Genera el PDF en memoria. Los borradores no se almacenan: siempre se generan al vuelo.
export async function renderInvoicePdfFor(tenantId: string, id: string, options: { draftWatermark?: boolean } = {}) {
  const doc = await getInvoice(tenantId, id)
  if (!doc) return null

  const [lines, breakdown, tenant, template] = await Promise.all([
    getInvoiceLines(id),
    getInvoiceBreakdown(id),
    loadTenant(tenantId),
    resolveTenantTemplate(tenantId, 'invoice'),
  ])

  const supabase = await createClient()
  const assets = await loadAssets(supabase, template, tenant)
  const model = buildInvoicePdfModel(
    { ...doc, status: options.draftWatermark ? 'draft' : doc.status },
    lines.map((line) => ({
      description: line.description,
      quantity: Number(line.quantity),
      unit_price: Number(line.unit_price),
      discount_pct: Number(line.discount_pct),
      vat_rate: Number(line.vat_rate),
      surcharge_rate: Number(line.surcharge_rate),
      line_base: line.line_base === null ? null : Number(line.line_base),
    })),
    breakdown.map((row) => ({
      vat_rate: Number(row.vat_rate),
      surcharge_rate: Number(row.surcharge_rate),
      base: Number(row.base),
      vat_amount: Number(row.vat_amount),
      surcharge_amount: Number(row.surcharge_amount),
    })),
    tenant,
    { hasLogo: assets.logo !== null, template }
  )
  return renderInvoicePdf(model, assets)
}

// Vista previa de una plantilla con datos ficticios. Usa el fondo guardado, no el sin guardar.
export async function renderTemplatePreview(tenantId: string, template: ResolvedTemplate, todayYmd: string): Promise<Buffer> {
  const tenant = await loadTenant(tenantId)
  const supabase = await createClient()
  const assets = await loadAssets(supabase, template, tenant)
  const model: InvoicePdfModel = buildInvoicePdfModel(
    sampleDocument(todayYmd),
    SAMPLE_LINES,
    SAMPLE_BREAKDOWN,
    tenant,
    { hasLogo: assets.logo !== null, template }
  )
  return renderInvoicePdf(model, assets)
}

// Asegura el PDF de una factura emitida en Storage y devuelve su ruta.
// Si ya existe pdf_path (ruta de Storage), la reutiliza. Si el objeto ya existe, lo reutiliza.
export async function ensureStoredInvoicePdf(tenantId: string, id: string): Promise<string> {
  const doc = await getInvoice(tenantId, id)
  if (!doc) throw new Error('La factura no existe o no tienes acceso.')
  if (doc.status === 'draft') throw new Error('Los borradores no se almacenan.')
  if (doc.pdf_path && !/^https?:\/\//.test(doc.pdf_path)) return doc.pdf_path
  if (!doc.full_number || !doc.issue_date) throw new Error('La factura no tiene número o fecha de emisión.')

  const buffer = await renderInvoicePdfFor(tenantId, id)
  if (!buffer) throw new Error('No se pudo generar el PDF.')

  const path = invoicePdfPath(tenantId, Number(doc.issue_date.slice(0, 4)), doc.full_number)
  const supabase = await createClient()
  const { error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(path, new Uint8Array(buffer), { contentType: 'application/pdf', upsert: false })

  if (error && !isAlreadyExists(error)) throw new Error(`No se pudo subir el PDF: ${error.message}`)

  const { error: updateError } = await supabase
    .from('documents')
    .update({ pdf_path: path })
    .eq('id', id)
    .eq('tenant_id', tenantId)
  if (updateError) throw new Error(`No se pudo guardar la ruta del PDF: ${updateError.message}`)

  return path
}

// Storage devuelve 409 / "already exists" si el objeto ya está. En ese caso se reutiliza.
export function isAlreadyExists(error: { message: string; statusCode?: string }): boolean {
  return error.statusCode === '409' || /already exists|duplicate/i.test(error.message)
}

export async function signedInvoiceUrl(
  path: string,
  downloadName?: string,
  expiresInSeconds: number = SIGNED_URL_SECONDS
): Promise<string> {
  const supabase = await createClient()
  const { data, error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(path, expiresInSeconds, downloadName ? { download: downloadName } : undefined)
  if (error || !data) throw new Error(`No se pudo firmar el enlace: ${error?.message ?? 'sin datos'}`)
  return data.signedUrl
}
