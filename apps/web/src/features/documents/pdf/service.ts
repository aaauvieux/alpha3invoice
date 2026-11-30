import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { getInvoice, getInvoiceBreakdown, getInvoiceLines } from '../queries'
import { DOCUMENTS_BUCKET, loadLogo } from './logo'
import { buildInvoicePdfModel, type PdfTenantInput } from './model'
import { renderInvoicePdf } from './render'

export const SIGNED_URL_SECONDS = 60

// Ruta de Storage: <tenant_id>/invoices/<año>/<número>.pdf
export function invoicePdfPath(tenantId: string, issueYear: number, fullNumber: string): string {
  const safeNumber = fullNumber.replace(/[/\\]/g, '-')
  return `${tenantId}/invoices/${issueYear}/${safeNumber}.pdf`
}

async function loadTenant(tenantId: string): Promise<PdfTenantInput & { logo_path: string | null }> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tenants')
    .select('legal_name, nif, address_line, postal_code, city, province, country, email, phone, document_footer, brand_color, logo_path')
    .eq('id', tenantId)
    .single()
  if (error) throw new Error(`No se pudo cargar la empresa: ${error.message}`)
  return data
}

// Carga todo lo necesario para el PDF de una factura del tenant. null si no existe o no hay acceso.
async function loadSource(tenantId: string, id: string) {
  const doc = await getInvoice(tenantId, id)
  if (!doc) return null
  const [lines, breakdown, tenant] = await Promise.all([
    getInvoiceLines(id),
    getInvoiceBreakdown(id),
    loadTenant(tenantId),
  ])
  return { doc, lines, breakdown, tenant }
}

// Genera el PDF en memoria. Los borradores no se almacenan: siempre se generan al vuelo.
export async function renderInvoicePdfFor(tenantId: string, id: string, options: { draftWatermark?: boolean } = {}) {
  const source = await loadSource(tenantId, id)
  if (!source) return null

  const supabase = await createClient()
  const logo = await loadLogo(supabase, source.tenant.logo_path)
  const model = buildInvoicePdfModel(
    { ...source.doc, status: options.draftWatermark ? 'draft' : source.doc.status },
    source.lines.map((line) => ({
      description: line.description,
      quantity: Number(line.quantity),
      unit_price: Number(line.unit_price),
      discount_pct: Number(line.discount_pct),
      vat_rate: Number(line.vat_rate),
      surcharge_rate: Number(line.surcharge_rate),
      line_base: line.line_base === null ? null : Number(line.line_base),
    })),
    source.breakdown.map((row) => ({
      vat_rate: Number(row.vat_rate),
      surcharge_rate: Number(row.surcharge_rate),
      base: Number(row.base),
      vat_amount: Number(row.vat_amount),
      surcharge_amount: Number(row.surcharge_amount),
    })),
    source.tenant,
    { hasLogo: logo !== null }
  )
  return renderInvoicePdf(model, logo)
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
