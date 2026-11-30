import 'server-only'
import { getActiveTenant } from '@/lib/tenant'
import { getDocumentAny } from '../queries'
import { isDocKind, KIND_FILE_PREFIX, type DocKind } from '../kinds'
import { ensureStoredDocumentPdf, renderDocumentPdfFor, signedInvoiceUrl } from './service'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Nombre de archivo seguro para Content-Disposition.
function safeFilename(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]/g, '_')
}

// GET de PDF para cualquier tipo de documento.
//  - Borrador: PDF generado al vuelo con marca de agua (no se almacena).
//  - Histórica con URL externa: redirección a esa URL.
//  - Emitido: se asegura el PDF en Storage y se redirige a una URL firmada de 60 s.
//  - ?download=1: descarga como adjunto con nombre por tipo (Presupuesto-P2026-0001.pdf, …).
export async function documentPdfResponse(request: Request, id: string): Promise<Response> {
  if (!UUID.test(id)) return new Response('No encontrado', { status: 404 })

  const active = await getActiveTenant()
  if (!active) return new Response('No autorizado', { status: 401 })
  const tenantId = active.tenant.id

  const doc = await getDocumentAny(tenantId, id)
  if (!doc) return new Response('No encontrado', { status: 404 })
  const kind: DocKind = isDocKind(doc.doc_type) ? doc.doc_type : 'invoice'

  const download = new URL(request.url).searchParams.get('download') === '1'

  try {
    if (doc.status === 'draft' && doc.legacy_table === null) {
      const buffer = await renderDocumentPdfFor(tenantId, id, { draftWatermark: true })
      if (!buffer) return new Response('No encontrado', { status: 404 })
      const disposition = download ? 'attachment' : 'inline'
      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `${disposition}; filename="Borrador-${safeFilename(id)}.pdf"`,
          'Cache-Control': 'no-store',
        },
      })
    }

    if (doc.pdf_path && /^https?:\/\//.test(doc.pdf_path)) {
      return Response.redirect(doc.pdf_path, 302)
    }

    const path = await ensureStoredDocumentPdf(tenantId, id)
    const filename = download ? `${KIND_FILE_PREFIX[kind]}-${safeFilename(doc.full_number ?? id)}.pdf` : undefined
    const signed = await signedInvoiceUrl(path, filename)
    return Response.redirect(signed, 302)
  } catch (error) {
    console.error('document pdf', id, error)
    return new Response('No se pudo generar el PDF. Inténtalo de nuevo.', { status: 500 })
  }
}
