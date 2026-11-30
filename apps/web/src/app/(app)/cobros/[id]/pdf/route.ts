import { getActiveTenant } from '@/lib/tenant'
import { getReceipt } from '@/features/payments/queries'
import { receiptSignedUrl } from '@/features/payments/pdf/receipt-service'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// GET /cobros/[id]/pdf: recibo en PDF (enlace firmado de 60 s). ?download=1 lo descarga como Recibo-<número>.pdf.
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  if (!UUID.test(id)) return new Response('No encontrado', { status: 404 })
  const active = await getActiveTenant()
  if (!active) return new Response('No autorizado', { status: 401 })
  const tenantId = active.tenant.id
  const receipt = await getReceipt(tenantId, id)
  if (!receipt) return new Response('No encontrado', { status: 404 })
  const download = new URL(request.url).searchParams.get('download') === '1'
  const name = download ? `Recibo-${(receipt.full_number ?? id).replace(/[^A-Za-z0-9._-]/g, '_')}.pdf` : undefined
  try {
    const signed = await receiptSignedUrl(tenantId, id, name)
    return Response.redirect(signed, 302)
  } catch (error) {
    console.error('receipt pdf', id, error instanceof Error ? error.name : 'unknown')
    return new Response('No se pudo generar el recibo. Inténtalo de nuevo.', { status: 500 })
  }
}
