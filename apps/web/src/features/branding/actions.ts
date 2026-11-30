'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveTenant } from '@/lib/tenant'
import type { Database } from '@/lib/supabase/database.types'
import { DOCUMENTS_BUCKET } from '../documents/pdf/logo'
import { listTaxRates } from '../documents/queries'
import { processBackground, processLogo, type ProcessedImage } from './image-processing'
import { MAX_UPLOAD_BYTES, validateUpload } from './image-validation'
import { docTypeSchema, fieldErrorsOf, parseVatRate, templateSettingsSchema } from './schema'
import { isSimplifiedLimit } from '../documents/simplified'
import { termsFromForm } from '../customers/schema'
import type { DocType } from './template'

export type BrandingState = {
  error?: string
  success?: string
  warning?: string
  fieldErrors?: Record<string, string[]>
} | null

type TemplateUpdate = Database['app']['Tables']['document_templates']['Update']
type TemplateRowDb = Database['app']['Tables']['document_templates']['Row']

const MEMBER_ERROR = 'Solo el propietario o un administrador puede cambiar la configuración de documentos.'
const LEGACY_FETCH_TIMEOUT_MS = 15_000
const ASPECT_WARNING = 'La imagen se recortará para cubrir la página'

// Sólo propietario y administrador. RLS vuelve a comprobarlo en la base de datos.
async function requireManager(): Promise<{ tenantId: string } | { error: string }> {
  const active = await getActiveTenant()
  if (!active) redirect('/')
  if (active.role === 'member') return { error: MEMBER_ERROR }
  return { tenantId: active.tenant.id }
}

function revalidateBranding() {
  revalidatePath('/configuracion/documentos')
  revalidatePath('/facturas/nueva')
  revalidatePath('/productos/nuevo')
}

function docTypeOf(value: FormDataEntryValue | null): DocType | null {
  const parsed = docTypeSchema.safeParse(String(value ?? ''))
  return parsed.success ? parsed.data : null
}

// Crea o actualiza la plantilla del tipo con un único upsert sobre (tenant_id, doc_type).
// Sólo se escriben los campos recibidos: el resto conserva su valor (o el por defecto al crear).
async function upsertTemplate(tenantId: string, docType: DocType, fields: TemplateUpdate): Promise<string | null> {
  const supabase = await createClient()
  const { error } = await supabase.from('document_templates').upsert(
    {
      ...fields,
      tenant_id: tenantId,
      doc_type: docType,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'tenant_id,doc_type' }
  )
  if (error) {
    console.error('branding upsert template', error.code)
    return 'No se pudo guardar la plantilla. Inténtalo de nuevo.'
  }
  return null
}

async function uploadObject(path: string, data: Buffer, contentType: string): Promise<string | null> {
  const supabase = await createClient()
  const { error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(path, new Uint8Array(data), { contentType, upsert: false })
  if (error) {
    console.error('branding upload', path, error.message)
    return 'No se pudo guardar la imagen. Inténtalo de nuevo.'
  }
  return null
}

// Valida y procesa un archivo subido. Devuelve el error para el usuario o la imagen procesada.
async function processUpload(
  bytes: Uint8Array,
  mime: string,
  process: (input: Uint8Array) => Promise<ProcessedImage>
): Promise<{ ok: true; image: ProcessedImage } | { ok: false; error: string }> {
  const check = validateUpload(bytes, mime)
  if (!check.ok) return { ok: false, error: check.error }
  try {
    return { ok: true, image: await process(bytes) }
  } catch (error) {
    console.error('branding process', error)
    return { ok: false, error: 'No se pudo procesar la imagen. Prueba con otro archivo.' }
  }
}

async function readUploadedFile(formData: FormData): Promise<File | null> {
  const file = formData.get('file')
  return file instanceof File && file.size > 0 ? file : null
}

// Descarga una imagen heredada (URL http/https). No reenvía el contenido; sólo se guarda procesada.
async function fetchLegacy(url: string): Promise<Uint8Array | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(LEGACY_FETCH_TIMEOUT_MS) })
    if (!response.ok) return null
    const declared = Number(response.headers.get('content-length') ?? 0)
    if (declared > MAX_UPLOAD_BYTES) return null
    return new Uint8Array(await response.arrayBuffer())
  } catch {
    return null
  }
}

const isLegacyUrl = (value: string | null | undefined): value is string => /^https?:\/\//.test(value ?? '')

export async function saveTemplateSettings(_prev: BrandingState, formData: FormData): Promise<BrandingState> {
  const parsed = templateSettingsSchema.safeParse({
    doc_type: String(formData.get('doc_type') ?? ''),
    margin_top_mm: String(formData.get('margin_top_mm') ?? ''),
    margin_bottom_mm: String(formData.get('margin_bottom_mm') ?? ''),
    margin_left_mm: String(formData.get('margin_left_mm') ?? ''),
    margin_right_mm: String(formData.get('margin_right_mm') ?? ''),
    accent_color: String(formData.get('accent_color') ?? ''),
    footer_text: String(formData.get('footer_text') ?? ''),
    show_logo: formData.get('show_logo') === 'on',
  })
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error) }

  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  const { doc_type, ...settings } = parsed.data
  const error = await upsertTemplate(access.tenantId, doc_type, {
    margin_top_mm: settings.margin_top_mm,
    margin_bottom_mm: settings.margin_bottom_mm,
    margin_left_mm: settings.margin_left_mm,
    margin_right_mm: settings.margin_right_mm,
    accent_color: settings.accent_color,
    footer_text: settings.footer_text,
    show_logo: settings.show_logo,
  })
  if (error) return { error }

  revalidateBranding()
  return { success: 'Plantilla guardada.' }
}

// Rectificativa: "Usar la de factura" = sin plantilla propia. Al desactivarlo se copia la de factura como punto de partida.
export async function setCreditNoteUsesInvoice(_prev: BrandingState, formData: FormData): Promise<BrandingState> {
  const useInvoice = formData.get('use_invoice') === 'on'
  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  const supabase = await createClient()
  if (useInvoice) {
    const { error } = await supabase
      .from('document_templates')
      .delete()
      .eq('tenant_id', access.tenantId)
      .eq('doc_type', 'credit_note')
    if (error) return { error: 'No se pudo guardar. Inténtalo de nuevo.' }
  } else {
    // Copia de la plantilla de factura como punto de partida. ignoreDuplicates: si ya existe
    // una plantilla propia de rectificativa, no se sobrescribe.
    const { data: invoice, error: invoiceError } = await supabase
      .from('document_templates')
      .select('background_path, margin_top_mm, margin_bottom_mm, margin_left_mm, margin_right_mm, accent_color, footer_text, show_logo')
      .eq('tenant_id', access.tenantId)
      .eq('doc_type', 'invoice')
      .maybeSingle()
    if (invoiceError) return { error: 'No se pudo leer la plantilla. Inténtalo de nuevo.' }

    const { error } = await supabase.from('document_templates').upsert(
      {
        tenant_id: access.tenantId,
        doc_type: 'credit_note',
        background_path: invoice?.background_path ?? null,
        margin_top_mm: invoice?.margin_top_mm ?? 20,
        margin_bottom_mm: invoice?.margin_bottom_mm ?? 20,
        margin_left_mm: invoice?.margin_left_mm ?? 15,
        margin_right_mm: invoice?.margin_right_mm ?? 15,
        accent_color: invoice?.accent_color ?? null,
        footer_text: invoice?.footer_text ?? null,
        show_logo: invoice?.show_logo ?? true,
      },
      { onConflict: 'tenant_id,doc_type', ignoreDuplicates: true }
    )
    if (error) return { error: 'No se pudo guardar. Inténtalo de nuevo.' }
  }

  revalidateBranding()
  return { success: useInvoice ? 'La rectificativa usará la plantilla de factura.' : 'La rectificativa tiene plantilla propia.' }
}

export async function uploadBackground(_prev: BrandingState, formData: FormData): Promise<BrandingState> {
  const docType = docTypeOf(formData.get('doc_type'))
  if (!docType) return { error: 'Tipo de documento no válido.' }
  const file = await readUploadedFile(formData)
  if (!file) return { error: 'Selecciona una imagen PNG o JPEG.' }

  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  const bytes = new Uint8Array(await file.arrayBuffer())
  const processed = await processUpload(bytes, file.type, processBackground)
  if (!processed.ok) return { error: processed.error }

  const path = `${access.tenantId}/branding/${docType}-background-${Date.now()}.jpg`
  const stored = await uploadObject(path, processed.image.data, 'image/jpeg')
  if (stored) return { error: stored }

  const error = await upsertTemplate(access.tenantId, docType, { background_path: path })
  if (error) return { error }

  revalidateBranding()
  return {
    success: 'Fondo guardado.',
    warning: processed.image.aspectWarning ? ASPECT_WARNING : undefined,
  }
}

export async function removeBackground(_prev: BrandingState, formData: FormData): Promise<BrandingState> {
  const docType = docTypeOf(formData.get('doc_type'))
  if (!docType) return { error: 'Tipo de documento no válido.' }

  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  const error = await upsertTemplate(access.tenantId, docType, { background_path: null })
  if (error) return { error }

  revalidateBranding()
  return { success: 'Fondo quitado.' }
}

export async function importLegacyBackground(_prev: BrandingState, formData: FormData): Promise<BrandingState> {
  const docType = docTypeOf(formData.get('doc_type'))
  if (!docType) return { error: 'Tipo de documento no válido.' }

  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  const supabase = await createClient()
  const { data: row, error: readError } = await supabase
    .from('document_templates')
    .select('background_path')
    .eq('tenant_id', access.tenantId)
    .eq('doc_type', docType)
    .maybeSingle()
  if (readError) return { error: 'No se pudo leer la plantilla. Inténtalo de nuevo.' }
  const source: TemplateRowDb['background_path'] = row?.background_path ?? null
  if (!isLegacyUrl(source)) return { error: 'No hay ninguna imagen heredada que importar.' }

  const bytes = await fetchLegacy(source)
  if (!bytes) return { error: 'No se pudo descargar la imagen heredada. Inténtalo más tarde.' }

  // Sin MIME declarado: la validación sólo se apoya en la firma de los bytes.
  const processed = await processUpload(bytes, '', processBackground)
  if (!processed.ok) return { error: processed.error }

  const path = `${access.tenantId}/branding/${docType}-background-${Date.now()}.jpg`
  const stored = await uploadObject(path, processed.image.data, 'image/jpeg')
  if (stored) return { error: stored }

  const error = await upsertTemplate(access.tenantId, docType, { background_path: path })
  if (error) return { error }

  revalidateBranding()
  return {
    success: 'Imagen importada a almacenamiento privado.',
    warning: processed.image.aspectWarning ? ASPECT_WARNING : undefined,
  }
}

async function saveLogoPath(tenantId: string, logoPath: string): Promise<string | null> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('tenants')
    .update({ logo_path: logoPath })
    .eq('id', tenantId)
  return error ? 'No se pudo guardar el logo. Inténtalo de nuevo.' : null
}

export async function uploadLogo(_prev: BrandingState, formData: FormData): Promise<BrandingState> {
  const file = await readUploadedFile(formData)
  if (!file) return { error: 'Selecciona una imagen PNG o JPEG.' }

  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  const bytes = new Uint8Array(await file.arrayBuffer())
  const processed = await processUpload(bytes, file.type, processLogo)
  if (!processed.ok) return { error: processed.error }

  const extension = processed.image.format === 'png' ? 'png' : 'jpg'
  const contentType = processed.image.format === 'png' ? 'image/png' : 'image/jpeg'
  const path = `${access.tenantId}/branding/logo-${Date.now()}.${extension}`
  const stored = await uploadObject(path, processed.image.data, contentType)
  if (stored) return { error: stored }

  const error = await saveLogoPath(access.tenantId, path)
  if (error) return { error }

  revalidateBranding()
  return { success: 'Logo guardado.' }
}

export async function importLegacyLogo(): Promise<BrandingState> {
  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  const supabase = await createClient()
  const { data: tenant, error: readError } = await supabase
    .from('tenants')
    .select('logo_path')
    .eq('id', access.tenantId)
    .single()
  if (readError) return { error: 'No se pudo leer la empresa. Inténtalo de nuevo.' }
  if (!isLegacyUrl(tenant.logo_path)) return { error: 'No hay ningún logo heredado que importar.' }

  const bytes = await fetchLegacy(tenant.logo_path)
  if (!bytes) return { error: 'No se pudo descargar el logo heredado. Inténtalo más tarde.' }

  const processed = await processUpload(bytes, '', processLogo)
  if (!processed.ok) return { error: processed.error }

  const extension = processed.image.format === 'png' ? 'png' : 'jpg'
  const contentType = processed.image.format === 'png' ? 'image/png' : 'image/jpeg'
  const path = `${access.tenantId}/branding/logo-${Date.now()}.${extension}`
  const stored = await uploadObject(path, processed.image.data, contentType)
  if (stored) return { error: stored }

  const error = await saveLogoPath(access.tenantId, path)
  if (error) return { error }

  revalidateBranding()
  return { success: 'Logo importado a almacenamiento privado.' }
}

export async function saveDefaultVatRate(_prev: BrandingState, formData: FormData): Promise<BrandingState> {
  const rate = parseVatRate(String(formData.get('default_vat_rate') ?? ''))
  if (rate === null) return { error: 'Tipo de IVA no válido.' }

  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  const rates = await listTaxRates('vat')
  if (!rates.some((row) => Number(row.rate) === rate)) {
    return { error: 'Ese tipo de IVA no está disponible.' }
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from('tenants')
    .update({ default_vat_rate: rate })
    .eq('id', access.tenantId)
  if (error) return { error: 'No se pudo guardar el IVA por defecto. Inténtalo de nuevo.' }

  revalidateBranding()
  return { success: 'IVA por defecto guardado.' }
}

// Límite de factura simplificada (F2) con IVA incluido: 400 € general o 3.000 € para las actividades
// del art. 4.1.b RD 1619/2012. Sólo propietario y administrador.
export async function saveSimplifiedLimit(_prev: BrandingState, formData: FormData): Promise<BrandingState> {
  const value = Number(String(formData.get('simplified_invoice_limit') ?? ''))
  if (!isSimplifiedLimit(value)) return { error: 'Límite no válido. Elige 400 € o 3.000 €.' }

  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  const supabase = await createClient()
  const { error } = await supabase
    .from('tenants')
    .update({ simplified_invoice_limit: value })
    .eq('id', access.tenantId)
  if (error) {
    console.error('saveSimplifiedLimit', error.code)
    return { error: 'No se pudo guardar el límite. Inténtalo de nuevo.' }
  }

  revalidateBranding()
  return { success: `Límite de factura simplificada: ${value} € (IVA incluido).` }
}

// Albaranes valorados (con precios e importes) o sin valorar (sólo cantidades y descripciones en el PDF).
export async function saveDeliveryValued(_prev: BrandingState, formData: FormData): Promise<BrandingState> {
  const valued = formData.get('delivery_note_valued') === 'on'
  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  const supabase = await createClient()
  const { error } = await supabase.from('tenants').update({ delivery_note_valued: valued }).eq('id', access.tenantId)
  if (error) {
    console.error('saveDeliveryValued', error.code)
    return { error: 'No se pudo guardar. Inténtalo de nuevo.' }
  }

  revalidateBranding()
  return { success: valued ? 'Los albaranes se imprimen valorados.' : 'Los albaranes se imprimen sin valorar.' }
}

// Condiciones de pago por defecto de la empresa (0–365 días). Sólo propietario y administrador.
export async function saveDefaultPaymentTerms(_prev: BrandingState, formData: FormData): Promise<BrandingState> {
  const choice = String(formData.get('default_payment_terms') ?? '')
  const custom = String(formData.get('default_payment_terms_custom') ?? '')
  const terms = termsFromForm(choice, custom)
  if (!terms.ok) return { error: terms.error }
  if (terms.value === null) return { error: 'Selecciona un plazo de pago.' }
  const access = await requireManager()
  if ('error' in access) return { error: access.error }

  const supabase = await createClient()
  const { error } = await supabase.from('tenants').update({ default_payment_terms_days: terms.value }).eq('id', access.tenantId)
  if (error) {
    console.error('saveDefaultPaymentTerms', error.code)
    return { error: 'No se pudo guardar. Inténtalo de nuevo.' }
  }

  revalidateBranding()
  return { success: terms.value === 0 ? 'Condiciones por defecto: contado.' : `Condiciones por defecto: ${terms.value} días.` }
}
