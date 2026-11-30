// Validación de imágenes subidas: sólo PNG y JPEG, por firma de bytes y no sólo por MIME declarado.
import { detectImageFormat, type ImageFormat } from '../documents/pdf/image-format'

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

export type UploadCheck = { ok: true; format: ImageFormat } | { ok: false; error: string }

const MIME_BY_FORMAT: Record<ImageFormat, string> = { png: 'image/png', jpg: 'image/jpeg' }

// declaredMime es el Content-Type del archivo subido (puede faltar o mentir).
export function validateUpload(bytes: Uint8Array, declaredMime: string): UploadCheck {
  if (bytes.byteLength === 0) return { ok: false, error: 'El archivo está vacío.' }
  if (bytes.byteLength > MAX_UPLOAD_BYTES) return { ok: false, error: 'La imagen supera los 10 MB.' }

  const format = detectImageFormat(bytes)
  if (!format) return { ok: false, error: 'Formato no admitido. Sube una imagen PNG o JPEG.' }

  const declared = declaredMime.toLowerCase().split(';')[0]?.trim() ?? ''
  if (declared && declared !== MIME_BY_FORMAT[format]) {
    return { ok: false, error: 'El contenido no coincide con la extensión o el tipo del archivo.' }
  }
  return { ok: true, format }
}
