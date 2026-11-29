import { headers } from 'next/headers'

// Origen de la petición actual (para emailRedirectTo y redirectTo).
export async function getOrigin(): Promise<string> {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const proto = h.get('x-forwarded-proto') ?? (host?.startsWith('localhost') ? 'http' : 'https')
  if (!host) throw new Error('No se pudo determinar el origen de la petición.')
  return `${proto}://${host}`
}
