import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'
import type { ImageAsset } from './document-frame'
import { BACKGROUND_TIMEOUT_MS, LOGO_TIMEOUT_MS, loadImageAsset } from './image-loader'

export { DOCUMENTS_BUCKET, loadBackgroundOrWarn } from './image-loader'

// Logo de la empresa. Si no se puede cargar, el PDF sale sin logo (no bloquea la factura).
export function loadLogo(supabase: SupabaseClient<Database, 'app'>, logoPath: string | null): Promise<ImageAsset | null> {
  return loadImageAsset(supabase, logoPath, LOGO_TIMEOUT_MS)
}

// Fondo de página, con el tiempo de espera propio del fondo (más grande que el logo).
export function loadBackgroundImage(supabase: SupabaseClient<Database, 'app'>, path: string): Promise<ImageAsset | null> {
  return loadImageAsset(supabase, path, BACKGROUND_TIMEOUT_MS)
}
