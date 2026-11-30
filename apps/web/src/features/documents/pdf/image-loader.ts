// Carga de imágenes (logo o fondo) desde Storage privado o URL externa heredada. Sin `server-only`
// para poder probarla. Nunca lanza: ante cualquier fallo devuelve null.
import { detectImageFormat } from './image-format'
import type { ImageAsset } from './document-frame'

export const DOCUMENTS_BUCKET = 'app-documents'
export const LOGO_TIMEOUT_MS = 3000
export const BACKGROUND_TIMEOUT_MS = 8000

// Subconjunto del cliente de Supabase que usa la carga (permite pruebas con dobles).
export type ImageStorage = {
  storage: {
    from: (bucket: string) => {
      download: (path: string) => Promise<{ data: Blob | null; error: { message: string } | null }>
    }
  }
}

const isHttp = (value: string) => /^https?:\/\//.test(value)

// Descarga con límite de tiempo. Devuelve null si se agota el tiempo o falla.
async function withTimeout<T>(task: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms)
  })
  try {
    return await Promise.race([task, timeout])
  } catch {
    return null
  } finally {
    if (timer) clearTimeout(timer)
  }
}

async function bytesFromUrl(url: string, ms: number): Promise<Uint8Array | null> {
  const response = await fetch(url, { signal: AbortSignal.timeout(ms) })
  if (!response.ok) return null
  return new Uint8Array(await response.arrayBuffer())
}

async function bytesFromStorage(client: ImageStorage, path: string): Promise<Uint8Array | null> {
  const { data, error } = await client.storage.from(DOCUMENTS_BUCKET).download(path)
  if (error || !data) return null
  return new Uint8Array(await data.arrayBuffer())
}

// Imagen PNG/JPEG. Devuelve null si falta, expira, falla la descarga o el formato no es PNG/JPEG.
export async function loadImageAsset(
  client: ImageStorage,
  path: string | null,
  timeoutMs: number = LOGO_TIMEOUT_MS
): Promise<ImageAsset | null> {
  if (!path) return null
  const bytes = await withTimeout(
    isHttp(path) ? bytesFromUrl(path, timeoutMs) : bytesFromStorage(client, path),
    timeoutMs
  )
  if (!bytes) return null
  const format = detectImageFormat(bytes)
  if (!format) return null
  return { data: Buffer.from(bytes), format }
}

export type BackgroundLoader = (path: string) => Promise<ImageAsset | null>

// Fondo de página. Si no se puede cargar, el PDF se genera sin fondo y se deja un aviso en el servidor.
// El aviso no incluye la ruta ni la URL (contienen identificadores del tenant).
export async function loadBackgroundOrWarn(
  path: string,
  load: BackgroundLoader,
  warn: (message: string) => void = (message) => console.warn(message)
): Promise<ImageAsset | null> {
  try {
    const image = await load(path)
    if (image) return image
  } catch {
    // Se trata igual que un fallo de carga.
  }
  warn('[pdf] No se pudo cargar el fondo de la plantilla; el documento se genera sin fondo.')
  return null
}
