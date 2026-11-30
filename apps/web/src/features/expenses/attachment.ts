// Ruta del original de un gasto en Storage: <tenant_id>/expenses/<año>/<gasto>.<ext>. Funciones puras.
import { EXPENSE_MIME_TYPES, type ExpenseMime } from './file-validation'

const EXPENSE_FOLDER = 'expenses'

const MIME_BY_EXTENSION: Record<string, ExpenseMime> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

export function attachmentPath(tenantId: string, year: number, expenseId: string, extension: string): string {
  return `${tenantId}/${EXPENSE_FOLDER}/${year}/${expenseId}.${extension}`
}

// Tipo MIME a partir de la extensión de la ruta guardada. Null si no es un formato admitido.
export function mimeForAttachment(path: string): ExpenseMime | null {
  const extension = path.split('.').pop()?.toLowerCase() ?? ''
  const mime = MIME_BY_EXTENSION[extension]
  return mime && (EXPENSE_MIME_TYPES as readonly string[]).includes(mime) ? mime : null
}

// Nombre de descarga: nombre base limpio + la extensión real de la ruta guardada (nunca sin extensión).
export function downloadFileName(baseName: string, path: string): string {
  const extension = path.split('.').pop()?.toLowerCase() ?? ''
  const clean = baseName
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
  return `${clean || 'factura'}.${extension}`
}

// Comprueba que la ruta pertenece al tenant indicado (defensa adicional antes de firmar o borrar).
export function belongsToTenant(path: string, tenantId: string): boolean {
  return path.startsWith(`${tenantId}/${EXPENSE_FOLDER}/`)
}
