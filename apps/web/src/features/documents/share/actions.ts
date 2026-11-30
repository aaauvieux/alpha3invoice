'use server'

import * as z from 'zod'
import { getDocumentAny } from '../queries'
import { isDocKind, KIND_FILE_PREFIX, type DocKind } from '../kinds'
import { ensureStoredDocumentPdf, signedInvoiceUrl } from '../pdf/service'
import { getActiveTenant } from '@/lib/tenant'
import { parseShareDays, shareDaysToSeconds } from './days'

export type ShareLinkResult =
  | { ok: true; url: string; expiresAt: string | null }
  | { ok: false; error: string }

const UUID = z.uuid({ error: 'Factura no válida.' })

// Nombre de descarga seguro para el encabezado Content-Disposition del enlace.
function downloadNameFor(kind: DocKind, fullNumber: string | null, id: string): string {
  return `${KIND_FILE_PREFIX[kind]}-${(fullNumber ?? id).replace(/[^A-Za-z0-9._-]/g, '_')}.pdf`
}

// Genera un enlace temporal al PDF de una factura emitida. No se guarda en la base de datos
// ni se registra en logs: la URL sólo vuelve al cliente que la ha pedido.
export async function createInvoiceShareLink(input: unknown): Promise<ShareLinkResult> {
  const parsedId = UUID.safeParse((input as { documentId?: unknown } | null)?.documentId)
  if (!parsedId.success) return { ok: false, error: 'Factura no válida.' }

  const days = parseShareDays((input as { days?: unknown } | null)?.days)
  if (days === null) return { ok: false, error: 'El plazo debe ser de 7, 30 o 90 días.' }

  const active = await getActiveTenant()
  if (!active) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }
  const tenantId = active.tenant.id

  const doc = await getDocumentAny(tenantId, parsedId.data)
  if (!doc) return { ok: false, error: 'La factura no existe o no tienes acceso.' }
  if (doc.status === 'draft' && doc.legacy_table === null) {
    return { ok: false, error: 'Sólo se pueden compartir facturas emitidas.' }
  }

  // Factura histórica con URL externa: se comparte tal cual, sin caducidad controlada.
  if (doc.pdf_path && /^https?:\/\//.test(doc.pdf_path)) {
    return { ok: true, url: doc.pdf_path, expiresAt: null }
  }

  try {
    const path = await ensureStoredDocumentPdf(tenantId, parsedId.data)
    const seconds = shareDaysToSeconds(days)
    const kind: DocKind = isDocKind(doc.doc_type) ? doc.doc_type : 'invoice'
    const url = await signedInvoiceUrl(path, downloadNameFor(kind, doc.full_number, doc.id), seconds)
    return {
      ok: true,
      url,
      expiresAt: new Date(Date.now() + seconds * 1000).toISOString(),
    }
  } catch (error) {
    // Sin URL en el mensaje de error ni en el registro.
    console.error('createInvoiceShareLink failed', parsedId.data, error instanceof Error ? error.name : 'unknown')
    return { ok: false, error: 'No se pudo generar el enlace. Inténtalo de nuevo.' }
  }
}
