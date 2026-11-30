import { documentPdfResponse } from '@/features/documents/pdf/document-pdf-response'

// GET /documentos/[id]/pdf: PDF de presupuestos, albaranes, rectificativas y facturas.
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  return documentPdfResponse(request, id)
}
