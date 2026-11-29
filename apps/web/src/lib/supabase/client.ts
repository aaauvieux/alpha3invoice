import { createBrowserClient } from '@supabase/ssr'
import type { Database } from './database.types'
import { getSupabaseEnv } from './env'

export function createClient() {
  const { url, key } = getSupabaseEnv()
  return createBrowserClient<Database, 'app'>(url, key, {
    db: { schema: 'app' },
  })
}
