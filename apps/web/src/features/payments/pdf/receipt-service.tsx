import 'server-only'
import { renderToBuffer } from '@react-pdf/renderer'
import { createClient } from '@/lib/supabase/server'
import { resolveTenantTemplate } from '../../branding/queries'
import { DOCUMENTS_BUCKET, loadBackgroundImage, loadBackgroundOrWarn } from '../../documents/pdf/logo'
import { isAlreadyExists, signedInvoiceUrl } from '../../documents/pdf/service'
import { getReceipt } from '../queries'
import { buildReceiptModel } from '../receipt-model'
import { ReceiptDocument } from './receipt-document'

// Ruta privada del recibo: <tenant>/receipts/<año>/<número>.pdf. Los anulados llevan sufijo propio.
export function receiptPdfPath(tenantId: string, year: number, fullNumber: string, cancelled: boolean): string {
  const safe = fullNumber.replace(/[/\\]/g, '-')
  return `${tenantId}/receipts/${year}/${safe}${cancelled ? '-anulado' : ''}.pdf`
}

// Genera el PDF del recibo (en memoria). Null si el cobro no existe o no hay acceso.
export async function renderReceiptPdfFor(tenantId: string, id: string): Promise<Buffer | null> {
  const receipt = await getReceipt(tenantId, id)
  if (!receipt) return null

  const supabase = await createClient()
  const { data: tenant, error } = await supabase.from('tenants').select('legal_name, nif').eq('id', tenantId).single()
  if (error) throw new Error(`No se pudo cargar la empresa: ${error.message}`)
  const template = await resolveTenantTemplate(tenantId, 'receipt')
  const background = template.backgroundPath
    ? await loadBackgroundOrWarn(template.backgroundPath, (path) => loadBackgroundImage(supabase, path))
    : null

  const model = buildReceiptModel({
    fullNumber: receipt.full_number,
    paymentDate: receipt.payment_date,
    amount: receipt.amount,
    method: receipt.method,
    reference: receipt.reference,
    status: receipt.status,
    customerName: receipt.customerName,
    issuerName: tenant.legal_name,
    issuerNif: tenant.nif,
    allocations: receipt.allocations.map((row) => ({ number: row.fullNumber, amount: row.amount })),
    unapplied: receipt.unapplied,
  })

  return renderToBuffer(
    <ReceiptDocument model={model} background={background} margins={template.marginsPt} footerText={template.footerText} />
  )
}

// Asegura el PDF del recibo en Storage y devuelve su ruta. Reutiliza la ruta guardada si coincide.
export async function ensureStoredReceiptPdf(tenantId: string, id: string): Promise<string> {
  const receipt = await getReceipt(tenantId, id)
  if (!receipt) throw new Error('El cobro no existe o no tienes acceso.')
  if (!receipt.full_number) throw new Error('El cobro no tiene número.')
  const cancelled = receipt.status === 'cancelled'
  const path = receiptPdfPath(tenantId, Number(receipt.payment_date.slice(0, 4)), receipt.full_number, cancelled)
  if (receipt.pdf_path === path) return path

  const buffer = await renderReceiptPdfFor(tenantId, id)
  if (!buffer) throw new Error('No se pudo generar el recibo.')

  const supabase = await createClient()
  const { error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(path, new Uint8Array(buffer), { contentType: 'application/pdf', upsert: false })
  if (error && !isAlreadyExists(error)) throw new Error(`No se pudo subir el recibo: ${error.message}`)

  const { error: updateError } = await supabase.from('payments').update({ pdf_path: path }).eq('id', id).eq('tenant_id', tenantId)
  if (updateError) console.error('receipt pdf_path', updateError.code)
  return path
}

// Enlace firmado temporal al recibo (60 s por defecto; se pasan los segundos al compartir).
export async function receiptSignedUrl(tenantId: string, id: string, downloadName: string | undefined, seconds?: number): Promise<string> {
  const path = await ensureStoredReceiptPdf(tenantId, id)
  return signedInvoiceUrl(path, downloadName, seconds)
}
