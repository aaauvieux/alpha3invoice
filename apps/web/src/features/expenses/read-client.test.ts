import { describe, expect, it, vi } from 'vitest'
import { readEndpoint, requestExpenseReading, statusFallbackMessage } from './read-client'

const ID = '7f9c2b1e-3d4a-4c5b-8e6f-1a2b3c4d5e6f'

describe('requestExpenseReading', () => {
  it('llama al endpoint POST del gasto y devuelve el resultado JSON', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ ok: true, warnings: ['x'] }), { status: 200 }))
    const result = await requestExpenseReading(ID, fetchImpl as unknown as typeof fetch)
    expect(result).toEqual({ ok: true, warnings: ['x'] })
    expect(fetchImpl).toHaveBeenCalledWith(readEndpoint(ID), expect.objectContaining({ method: 'POST' }))
  })

  it('un 504 de Vercel (HTML, sin JSON) se traduce a mensaje de tiempo agotado', async () => {
    const fetchImpl = vi.fn(async () => new Response('<html>Gateway Timeout</html>', { status: 504 }))
    const result = await requestExpenseReading(ID, fetchImpl as unknown as typeof fetch)
    expect(result).toEqual({ ok: false, error: statusFallbackMessage(504) })
    expect(result.ok === false && result.error).toContain('demasiado')
  })

  it('error de red: mensaje de conexión', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    const result = await requestExpenseReading(ID, fetchImpl as unknown as typeof fetch)
    expect(result.ok).toBe(false)
  })

  it('401 sin JSON: mensaje de sesión caducada', () => {
    expect(statusFallbackMessage(401)).toContain('sesión')
  })
})
