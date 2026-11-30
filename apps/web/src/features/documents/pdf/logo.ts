import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'
import { detectImageFormat } from './image-format'
import type { LogoAsset } from './invoice-document'

export const DOCUMENTS_BUCKET = 'app-documents'
export const LOGO_TIMEOUT_MS = 3000

const isHttp = (value: string) => /^https?:\/\//.test(value)

// Descarga con límite de tiempo. Nunca lanza: si algo falla, devuelve null.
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

async function bytesFromUrl(url: string): Promise<Uint8Array | null> {
  const response = await fetch(url, { signal: AbortSignal.timeout(LOGO_TIMEOUT_MS) })
  if (!response.ok) return null
  return new Uint8Array(await response.arrayBuffer())
}

async function bytesFromStorage(
  supabase: SupabaseClient<Database, 'app'>,
  path: string
): Promise<Uint8Array | null> {
  const { data, error } = await supabase.storage.from(DOCUMENTS_BUCKET).download(path)
  if (error || !data) return null
  return new Uint8Array(await data.arrayBuffer())
}

// Logo de la empresa: URL externa (legado) o ruta de Storage. Formatos PNG/JPEG únicamente.
export async function loadLogo(
  supabase: SupabaseClient<Database, 'app'>,
  logoPath: string | null
): Promise<LogoAsset | null> {
  if (!logoPath) return null
  const bytes = await withTimeout(
    isHttp(logoPath) ? bytesFromUrl(logoPath) : bytesFromStorage(supabase, logoPath),
    LOGO_TIMEOUT_MS
  )
  if (!bytes) return null
  const format = detectImageFormat(bytes)
  if (!format) return null
  return { data: Buffer.from(bytes), format }
}
