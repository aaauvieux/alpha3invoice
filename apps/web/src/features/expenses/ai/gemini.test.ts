import { describe, expect, it, vi } from 'vitest'
import {
  backoffDelay,
  classifyStatus,
  extractWithGemini,
  GEMINI_USER_MESSAGE,
  GeminiError,
  geminiStatusMessage,
  isGemini3,
  parseRetryAfter,
  parseThinkingLevel,
  thinkingConfigFor,
  type GeminiFetch,
  type LogEvent,
} from './gemini'

const base = {
  apiKey: 'test-key',
  models: ['gemini-test'],
  systemPrompt: 'sistema',
  responseSchema: { type: 'OBJECT' },
  file: { mimeType: 'application/pdf', bytes: new Uint8Array([1, 2, 3]) },
  thinkingLevel: 'low' as const,
  backoffMs: [0, 0],
}

function okResponse(text: string) {
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 })
}

function errorResponse(status: number, message?: string, headers?: Record<string, string>) {
  return new Response(JSON.stringify(message ? { error: { message } } : {}), { status, headers })
}

function modelOf(call: unknown[]): string {
  return String((call[0] as string).split('/models/')[1]).split(':')[0]
}

describe('parseThinkingLevel', () => {
  it('usa low por defecto y acepta los niveles válidos', () => {
    expect(parseThinkingLevel(undefined)).toBe('low')
    expect(parseThinkingLevel('bogus')).toBe('low')
    expect(parseThinkingLevel(' MINIMAL ')).toBe('minimal')
  })
})

describe('isGemini3 y thinkingConfigFor', () => {
  it('thinkingLevel para Gemini 3.x; thinkingBudget 0 para el resto', () => {
    expect(isGemini3('gemini-3.8-flash')).toBe(true)
    expect(isGemini3('gemini-3-pro')).toBe(true)
    expect(isGemini3('gemini-2.5-flash')).toBe(false)
    expect(isGemini3('gemini-30-x')).toBe(false)
    expect(thinkingConfigFor('gemini-3.8-flash', 'medium')).toEqual({ thinkingLevel: 'medium' })
    expect(thinkingConfigFor('gemini-2.5-flash', 'medium')).toEqual({ thinkingBudget: 0 })
  })
})

describe('classifyStatus', () => {
  it('429 y 503 reintentan; 500/502/504 pasan de modelo; 400/401/403 se detienen', () => {
    expect(classifyStatus(429)).toBe('retry')
    expect(classifyStatus(503)).toBe('retry')
    expect(classifyStatus(500)).toBe('next')
    expect(classifyStatus(502)).toBe('next')
    expect(classifyStatus(504)).toBe('next')
    expect(classifyStatus(400)).toBe('stop')
    expect(classifyStatus(401)).toBe('stop')
    expect(classifyStatus(403)).toBe('stop')
  })

  it('404 solo pasa de modelo si dice "not found"', () => {
    expect(classifyStatus(404, 'models/x is not found for API version v1beta')).toBe('next')
    expect(classifyStatus(404, 'bad request')).toBe('stop')
    expect(classifyStatus(404)).toBe('stop')
  })
})

describe('backoff y Retry-After', () => {
  it('backoff exponencial con jitter de ±20 %', () => {
    expect(backoffDelay(0, [1500, 4000], undefined, () => 0)).toBe(1200)
    expect(backoffDelay(0, [1500, 4000], undefined, () => 0.5)).toBe(1500)
    expect(backoffDelay(1, [1500, 4000], undefined, () => 0.5)).toBe(4000)
  })

  it('Retry-After manda y se limita a 8 s', () => {
    expect(backoffDelay(0, [1500, 4000], 20_000)).toBe(8000)
    expect(backoffDelay(0, [1500, 4000], 2000)).toBe(2000)
    expect(parseRetryAfter('3')).toBe(3000)
    expect(parseRetryAfter('Wed, 21 Oct 2026 07:28:00 GMT')).toBeUndefined()
    expect(parseRetryAfter(null)).toBeUndefined()
  })
})

describe('extractWithGemini: configuración de la petición', () => {
  it('envía thinkingConfig de nivel para Gemini 3, la clave en cabecera y el documento en base64', async () => {
    const fetchImpl = vi.fn<GeminiFetch>(async () => okResponse('{"total": 121}'))
    const result = await extractWithGemini({ ...base, models: ['gemini-3.8-flash'], fetchImpl })

    expect(result).toEqual({ data: { total: 121 }, model: 'gemini-3.8-flash', attempts: 1 })
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent')
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key')
    const body = JSON.parse(init.body as string)
    expect(body.generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'low' })
    expect(body.generationConfig.responseMimeType).toBe('application/json')
    expect(body.contents[0].parts[0].inline_data).toEqual({ mime_type: 'application/pdf', data: 'AQID' })
  })

  it('para 2.5 envía thinkingBudget 0', async () => {
    const fetchImpl = vi.fn<GeminiFetch>(async () => okResponse('{"a": 1}'))
    await extractWithGemini({ ...base, models: ['gemini-2.5-flash'], fetchImpl })
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body as string).generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 })
  })
})

describe('extractWithGemini: reintentos y cadena de modelos', () => {
  it('429 se reintenta en el mismo modelo y luego responde', async () => {
    const fetchImpl = vi.fn<GeminiFetch>().mockResolvedValueOnce(errorResponse(429)).mockResolvedValueOnce(okResponse('{"ok": true}'))
    const result = await extractWithGemini({ ...base, fetchImpl })
    expect(result.data).toEqual({ ok: true })
    expect(result.attempts).toBe(2)
    expect(modelOf(fetchImpl.mock.calls[1])).toBe('gemini-test')
  })

  it('503 agota los 3 intentos del primario y pasa al respaldo', async () => {
    const fetchImpl = vi
      .fn<GeminiFetch>()
      .mockResolvedValueOnce(errorResponse(503))
      .mockResolvedValueOnce(errorResponse(503))
      .mockResolvedValueOnce(errorResponse(503))
      .mockResolvedValueOnce(okResponse('{"total": 5}'))
    const result = await extractWithGemini({ ...base, models: ['gemini-3.8-flash', 'gemini-2.5-flash'], fetchImpl })
    expect(result).toEqual({ data: { total: 5 }, model: 'gemini-2.5-flash', attempts: 4 })
    expect(fetchImpl.mock.calls.slice(0, 3).map(modelOf)).toEqual(['gemini-3.8-flash', 'gemini-3.8-flash', 'gemini-3.8-flash'])
  })

  it('500 pasa de modelo sin reintentar el primario', async () => {
    const fetchImpl = vi.fn<GeminiFetch>().mockResolvedValueOnce(errorResponse(500)).mockResolvedValueOnce(okResponse('{"a": 1}'))
    const result = await extractWithGemini({ ...base, models: ['m1', 'm2'], fetchImpl })
    expect(result.model).toBe('m2')
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('404 "not found" pasa al respaldo', async () => {
    const fetchImpl = vi.fn<GeminiFetch>().mockResolvedValueOnce(errorResponse(404, 'models/m1 is not found')).mockResolvedValueOnce(okResponse('{"a": 1}'))
    const result = await extractWithGemini({ ...base, models: ['m1', 'm2'], fetchImpl })
    expect(result.model).toBe('m2')
  })

  it('400, 401 y 403 se muestran de inmediato, sin cambiar de modelo', async () => {
    for (const status of [400, 401, 403]) {
      const fetchImpl = vi.fn<GeminiFetch>(async () => errorResponse(status, 'nope'))
      await expect(extractWithGemini({ ...base, models: ['m1', 'm2'], fetchImpl })).rejects.toMatchObject({ message: geminiStatusMessage(status) })
      expect(fetchImpl).toHaveBeenCalledTimes(1)
    }
  })

  it('todos los modelos saturados: mensaje de saturación', async () => {
    const fetchImpl = vi.fn<GeminiFetch>(async () => errorResponse(503))
    await expect(extractWithGemini({ ...base, models: ['m1', 'm2'], fetchImpl })).rejects.toMatchObject({
      message: GEMINI_USER_MESSAGE.overloaded,
    })
    expect(fetchImpl).toHaveBeenCalledTimes(6)
  })

  it('un 500 en el último modelo muestra el mensaje de ese código, no el de saturación', async () => {
    const fetchImpl = vi.fn<GeminiFetch>().mockResolvedValueOnce(errorResponse(503)).mockResolvedValueOnce(errorResponse(503)).mockResolvedValueOnce(errorResponse(503)).mockResolvedValueOnce(errorResponse(500))
    await expect(extractWithGemini({ ...base, models: ['m1', 'm2'], fetchImpl })).rejects.toMatchObject({ message: geminiStatusMessage(500) })
  })

  it('un tiempo agotado no se repite con el mismo modelo, pasa al siguiente', async () => {
    const fetchImpl = vi.fn<GeminiFetch>((url, init) => {
      if (url.includes('/m1:')) {
        return new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))
      }
      return Promise.resolve(okResponse('{"a": 1}'))
    })
    const result = await extractWithGemini({ ...base, models: ['m1', 'm2'], fetchImpl, timeoutMs: 5 })
    expect(result.model).toBe('m2')
    expect(fetchImpl.mock.calls.filter((c) => c[0].includes('/m1:'))).toHaveLength(1)
  })

  it('con el presupuesto agotado no empieza otro intento', async () => {
    const fetchImpl = vi.fn<GeminiFetch>(async () => errorResponse(503))
    await expect(
      extractWithGemini({ ...base, models: ['m1'], fetchImpl, backoffMs: [600, 600], totalBudgetMs: 1000, minAttemptBudgetMs: 900 })
    ).rejects.toMatchObject({ message: GEMINI_USER_MESSAGE.overloaded })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('respuesta que no es JSON válido: error legible, pasa al siguiente modelo', async () => {
    const fetchImpl = vi.fn<GeminiFetch>().mockResolvedValueOnce(okResponse('{"total": ')).mockResolvedValueOnce(okResponse('{"a": 2}'))
    const result = await extractWithGemini({ ...base, models: ['m1', 'm2'], fetchImpl })
    expect(result.model).toBe('m2')
  })
})

describe('extractWithGemini: registro', () => {
  it('una línea por intento con modelo, número, estado y duración; sin clave, documento ni respuesta', async () => {
    const events: LogEvent[] = []
    const fetchImpl = vi.fn<GeminiFetch>().mockResolvedValueOnce(errorResponse(429, 'Quota exceeded')).mockResolvedValueOnce(okResponse('{"total": 2}'))
    await extractWithGemini({ ...base, fetchImpl, log: (e) => events.push(e) })

    expect(events.map((e) => e.outcome)).toEqual(['http_error', 'ok'])
    expect(events[0]).toMatchObject({ status: 429, model: 'gemini-test', attempt: 1, mimeType: 'application/pdf' })
    expect(events[1]).toMatchObject({ attempt: 2, outcome: 'ok', status: 200 })
    expect(typeof events[1].durationMs).toBe('number')
    const serialized = JSON.stringify(events)
    expect(serialized).not.toContain('test-key')
    expect(serialized).not.toContain('AQID')
    expect(serialized).not.toContain('total')
    expect(serialized).not.toContain('sistema')
  })
})

describe('geminiStatusMessage', () => {
  it('da un mensaje en español para cada grupo de código', () => {
    expect(geminiStatusMessage(401)).toContain('GEMINI_API_KEY')
    expect(geminiStatusMessage(404)).toContain('GEMINI_MODEL')
    expect(geminiStatusMessage(429)).toContain('límite')
    expect(geminiStatusMessage(502)).toContain('502')
    expect(geminiStatusMessage(418)).toContain('418')
  })

  it('GeminiError conserva acción y estado', () => {
    const error = new GeminiError('x', 'retry', 503, 2000)
    expect(error.action).toBe('retry')
    expect(error.retryAfterMs).toBe(2000)
  })
})
