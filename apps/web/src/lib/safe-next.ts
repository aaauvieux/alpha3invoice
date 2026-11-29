// Sólo rutas relativas internas. Evita open redirects (//host, /\host y esquemas).
export function safeNext(
  value: FormDataEntryValue | string | null | undefined,
  fallback = '/'
): string {
  if (typeof value !== 'string') return fallback
  if (!value.startsWith('/')) return fallback
  if (value.startsWith('//') || value.startsWith('/\\')) return fallback
  return value
}
