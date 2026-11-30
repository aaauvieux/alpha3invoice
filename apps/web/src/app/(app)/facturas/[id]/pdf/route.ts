import { documentPdfResponse } from '@/features/documents/pdf/document-pdf-response'

// GET /facturas/[id]/pdf: mismo manejador que /documentos/[id]/pdf (cualquier tipo de documento).
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  return documentPdfResponse(request, id)
}
