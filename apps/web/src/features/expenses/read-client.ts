// Llamada al endpoint de lectura IA desde el navegador. Sin dependencias de servidor.
// Traduce cualquier respuesta (también HTML o vacía de Vercel en un 504) a un resultado en español.

export type ReadOutcome = { ok: true; warnings: string[] } | { ok: false; error: string }

export function readEndpoint(expenseId: string): string {
  return `/api/gastos/${expenseId}/leer`
}

// Mensaje cuando la respuesta no trae JSON utilizable.
export function statusFallbackMessage(status: number): string {
  if (status === 401 || status === 403) return 'Tu sesión ha caducado. Vuelve a entrar e inténtalo de nuevo.'
  if (status === 408 || status === 504) return 'La lectura ha tardado demasiado en el servidor y se ha cancelado. Inténtalo de nuevo.'
  if (status === 429) return 'Hay demasiadas lecturas seguidas. Espera un minuto e inténtalo de nuevo.'
  return `No se pudo completar la lectura (error ${status}). Inténtalo de nuevo.`
}

function isOutcome(value: unknown): value is ReadOutcome {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as { ok?: unknown; warnings?: unknown; error?: unknown }
  if (candidate.ok === true) return Array.isArray(candidate.warnings)
  return candidate.ok === false && typeof candidate.error === 'string'
}

export async function requestExpenseReading(expenseId: string, fetchImpl: typeof fetch = fetch): Promise<ReadOutcome> {
  let response: Response
  try {
    response = await fetchImpl(readEndpoint(expenseId), { method: 'POST', headers: { accept: 'application/json' } })
  } catch {
    return { ok: false, error: 'Sin conexión con el servidor. Inténtalo de nuevo.' }
  }
  let body: unknown = null
  try {
    body = await response.json()
  } catch {
    body = null
  }
  if (isOutcome(body)) return body
  return { ok: false, error: statusFallbackMessage(response.status) }
}
