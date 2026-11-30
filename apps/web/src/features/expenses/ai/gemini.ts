// Cliente mínimo de la API de Gemini (generateContent) con cadena de modelos. Solo se usa desde el servidor.
// No se registran nunca la clave, el contenido del documento ni la respuesta completa. Cada intento
// deja una línea de log: modelo, número de intento, estado HTTP y duración.
import { parseJsonText } from './extraction'

const GEMINI_TIMEOUT_MS = 75_000
// Presupuesto total de la lectura (todos los modelos y reintentos). Cabe en maxDuration de la ruta (120 s).
const GEMINI_TOTAL_BUDGET_MS = 110_000
// No se empieza un intento nuevo si quedan menos de esto.
const MIN_ATTEMPT_BUDGET_MS = 15_000
const MAX_ATTEMPTS_PER_MODEL = 3
// Esperas antes del 2.º y 3.er intento de un mismo modelo (con jitter).
const DEFAULT_BACKOFF_MS = [1_500, 4_000]
const RETRY_AFTER_CAP_MS = 8_000
const JITTER = 0.2
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models'

export type GeminiFetch = (input: string, init: RequestInit) => Promise<Response>
export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high'
const THINKING_LEVELS: readonly ThinkingLevel[] = ['minimal', 'low', 'medium', 'high']
const DEFAULT_THINKING_LEVEL: ThinkingLevel = 'low'

// Valor de GEMINI_THINKING_LEVEL. Cualquier valor desconocido o vacío usa el predeterminado.
export function parseThinkingLevel(value: string | undefined): ThinkingLevel {
  const normalized = value?.trim().toLowerCase() ?? ''
  return (THINKING_LEVELS as readonly string[]).includes(normalized) ? (normalized as ThinkingLevel) : DEFAULT_THINKING_LEVEL
}

// Gemini 3.x acepta thinkingLevel; los 2.5 se controlan con thinkingBudget.
export function isGemini3(model: string): boolean {
  return /^gemini-3(?:[.-]|$)/i.test(model)
}

export type ThinkingConfig = { thinkingLevel: ThinkingLevel } | { thinkingBudget: number }

export function thinkingConfigFor(model: string, level: ThinkingLevel): ThinkingConfig {
  return isGemini3(model) ? { thinkingLevel: level } : { thinkingBudget: 0 }
}

export type LogEvent = {
  model: string
  attempt: number
  mimeType: string
  thinking: string
  durationMs: number
  outcome: 'ok' | 'http_error' | 'timeout' | 'network_error' | 'bad_response'
  status?: number
  errorMessage?: string
}

// Qué hacer tras un fallo: 'retry' (mismo modelo, con espera), 'next' (siguiente modelo) o 'stop' (error de configuración).
export type GeminiAction = 'retry' | 'next' | 'stop'

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly action: GeminiAction,
    readonly status?: number,
    readonly retryAfterMs?: number
  ) {
    super(message)
  }
}

export const GEMINI_USER_MESSAGE = {
  timeout: 'La lectura ha tardado demasiado y se ha cancelado. Inténtalo de nuevo o introduce los datos a mano.',
  unavailable: 'El servicio de lectura no está disponible ahora mismo. Inténtalo de nuevo más tarde.',
  badResponse: 'No se ha podido interpretar la respuesta de la lectura. Revisa los datos a mano.',
  overloaded: 'Gemini está saturado en este momento. Inténtalo de nuevo en unos minutos.',
} as const

// Mensaje en español según el código HTTP de Gemini.
export function geminiStatusMessage(status: number): string {
  if (status === 400) return 'Gemini ha rechazado la solicitud (400). Prueba con otro fichero o introduce los datos a mano.'
  if (status === 401 || status === 403) return 'La clave de Gemini no es válida o no tiene permiso (' + status + '). Revisa GEMINI_API_KEY en el servidor.'
  if (status === 404) return 'El modelo de Gemini configurado no existe o no está disponible (404). Revisa GEMINI_MODEL.'
  if (status === 429) return 'Gemini tiene el límite de peticiones alcanzado (429). Inténtalo de nuevo en un minuto.'
  if (status >= 500) return 'El servicio de Gemini está fallando (' + status + '). Inténtalo más tarde.'
  return 'Gemini ha devuelto un error inesperado (' + status + '). Inténtalo de nuevo o introduce los datos a mano.'
}

// Clasificación de un error HTTP. 429/503: reintento con espera; 500/502/504 y otros 5xx: siguiente modelo;
// 404 "not found": siguiente modelo; 400/401/403 y el resto de 4xx: error de configuración, se detiene.
export function classifyStatus(status: number, errorMessage?: string): GeminiAction {
  if (status === 429 || status === 503) return 'retry'
  if (status === 404) return /not found/i.test(errorMessage ?? '') ? 'next' : 'stop'
  if (status >= 500) return 'next'
  return 'stop'
}

// Retry-After en segundos. Se ignoran valores no numéricos.
export function parseRetryAfter(value: string | null): number | undefined {
  if (value === null) return undefined
  const seconds = Number(value.trim())
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : undefined
}

// Espera antes del siguiente intento del mismo modelo. Retry-After manda (con tope), si no, backoff con jitter.
export function backoffDelay(retryIndex: number, backoffMs: readonly number[], retryAfterMs?: number, random: () => number = Math.random): number {
  if (retryAfterMs !== undefined) return Math.min(retryAfterMs, RETRY_AFTER_CAP_MS)
  const base = backoffMs[Math.min(retryIndex, backoffMs.length - 1)] ?? 0
  if (base === 0) return 0
  return Math.round(base * (1 - JITTER + random() * 2 * JITTER))
}

function defaultLog(event: LogEvent) {
  console.info('[gemini]', JSON.stringify(event))
}

function toBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64')
}

function buildBody(input: ExtractWithGeminiInput, model: string) {
  return {
    systemInstruction: { parts: [{ text: input.systemPrompt }] },
    contents: [
      {
        role: 'user',
        parts: [
          { inline_data: { mime_type: input.file.mimeType, data: toBase64(input.file.bytes) } },
          { text: 'Extrae los datos de esta factura según el esquema.' },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: input.responseSchema,
      temperature: 0,
      thinkingConfig: thinkingConfigFor(model, input.thinkingLevel),
    },
  }
}

// Mensaje de error que devuelve Gemini en su JSON ({ error: { message } }), recortado. Nunca el cuerpo entero.
async function readErrorMessage(response: Response): Promise<string | undefined> {
  try {
    const payload = (await response.json()) as { error?: { message?: unknown } }
    const message = payload.error?.message
    return typeof message === 'string' ? message.slice(0, 200) : undefined
  } catch {
    return undefined
  }
}

function thinkingLabel(config: ThinkingConfig): string {
  return 'thinkingLevel' in config ? `level:${config.thinkingLevel}` : `budget:${config.thinkingBudget}`
}

// Un intento con tiempo límite contra un modelo.
async function callOnce(input: ExtractWithGeminiInput, model: string, attempt: number, timeoutMs: number, fetchImpl: GeminiFetch): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const log = input.log ?? defaultLog
  const started = Date.now()
  const base = { model, attempt, mimeType: input.file.mimeType, thinking: thinkingLabel(thinkingConfigFor(model, input.thinkingLevel)) }
  try {
    const response = await fetchImpl(`${API_BASE}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': input.apiKey },
      body: JSON.stringify(buildBody(input, model)),
      signal: controller.signal,
    })
    const durationMs = Date.now() - started
    if (!response.ok) {
      const errorMessage = await readErrorMessage(response)
      log({ ...base, durationMs, outcome: 'http_error', status: response.status, errorMessage })
      throw new GeminiError(
        geminiStatusMessage(response.status),
        classifyStatus(response.status, errorMessage),
        response.status,
        parseRetryAfter(response.headers.get('retry-after'))
      )
    }
    const payload = (await response.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
    const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? ''
    const parsed = parseJsonText(text)
    if (parsed === null) {
      log({ ...base, durationMs, outcome: 'bad_response', status: response.status })
      throw new GeminiError(GEMINI_USER_MESSAGE.badResponse, 'next', response.status)
    }
    log({ ...base, durationMs, outcome: 'ok', status: response.status })
    return parsed
  } catch (error) {
    if (error instanceof GeminiError) throw error
    const durationMs = Date.now() - started
    if (error instanceof DOMException && error.name === 'AbortError') {
      log({ ...base, durationMs, outcome: 'timeout' })
      // Un tiempo agotado no se reintenta con el mismo modelo; se pasa al siguiente.
      throw new GeminiError(GEMINI_USER_MESSAGE.timeout, 'next')
    }
    log({ ...base, durationMs, outcome: 'network_error' })
    throw new GeminiError(GEMINI_USER_MESSAGE.unavailable, 'next')
  } finally {
    clearTimeout(timer)
  }
}

export type ExtractWithGeminiInput = {
  apiKey: string
  // Cadena de modelos: el primero es el primario; los siguientes son respaldos.
  models: string[]
  systemPrompt: string
  responseSchema: unknown
  file: { mimeType: string; bytes: Uint8Array }
  thinkingLevel: ThinkingLevel
  fetchImpl?: GeminiFetch
  timeoutMs?: number
  totalBudgetMs?: number
  minAttemptBudgetMs?: number
  backoffMs?: readonly number[]
  log?: (event: LogEvent) => void
}

export type ExtractResult = {
  data: unknown
  // Modelo que produjo la extracción.
  model: string
  // Llamadas realizadas en total (todos los modelos y reintentos).
  attempts: number
}

// Extrae el JSON de la factura recorriendo la cadena de modelos. Dentro de cada modelo reintenta
// 429/503 con backoff; al agotarlos, o ante 5xx/timeout/404 de modelo, pasa al siguiente.
export async function extractWithGemini(input: ExtractWithGeminiInput): Promise<ExtractResult> {
  const fetchImpl = input.fetchImpl ?? (fetch as GeminiFetch)
  const timeoutMs = input.timeoutMs ?? GEMINI_TIMEOUT_MS
  const budget = input.totalBudgetMs ?? GEMINI_TOTAL_BUDGET_MS
  const minBudget = input.minAttemptBudgetMs ?? MIN_ATTEMPT_BUDGET_MS
  const backoffMs = input.backoffMs ?? DEFAULT_BACKOFF_MS
  const started = Date.now()
  const remaining = () => budget - (Date.now() - started)

  let attempts = 0
  let lastError: GeminiError | undefined
  // Estado HTTP del último fallo de cada modelo intentado (undefined si no fue un fallo HTTP).
  const modelFailures: (number | undefined)[] = []

  outer: for (const model of input.models) {
    let modelStatus: number | undefined
    for (let attempt = 1; attempt <= MAX_ATTEMPTS_PER_MODEL; attempt++) {
      if (remaining() < minBudget) break outer
      attempts += 1
      try {
        const data = await callOnce(input, model, attempt, Math.min(timeoutMs, remaining()), fetchImpl)
        return { data, model, attempts }
      } catch (error) {
        if (!(error instanceof GeminiError)) throw error
        lastError = error
        modelStatus = error.status
        if (error.action === 'stop') throw error
        if (error.action === 'retry' && attempt < MAX_ATTEMPTS_PER_MODEL) {
          const wait = backoffDelay(attempt - 1, backoffMs, error.retryAfterMs)
          if (remaining() - wait < minBudget) break
          await new Promise((resolve) => setTimeout(resolve, wait))
          continue
        }
        break
      }
    }
    modelFailures.push(modelStatus)
  }

  // Todos los modelos saturados (429/503): mensaje específico de saturación.
  const allOverloaded = modelFailures.length === input.models.length && modelFailures.every((status) => status === 429 || status === 503)
  if (allOverloaded) throw new GeminiError(GEMINI_USER_MESSAGE.overloaded, 'stop', 503)
  throw lastError ?? new GeminiError(GEMINI_USER_MESSAGE.timeout, 'stop')
}
