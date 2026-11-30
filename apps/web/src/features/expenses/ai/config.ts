import 'server-only'
import { parseThinkingLevel, type ThinkingLevel } from './gemini'
import { resolveModelChain } from './models'

// Configuración de Gemini. Se lee de forma perezosa para que el resto de la app arranque sin la clave.
// Nunca se registran ni se devuelven los valores: solo se informa de qué falta.
// La clave no se valida por formato: su prefijo puede variar según el tipo de clave.

export type GeminiConfig = { apiKey: string; models: string[]; thinkingLevel: ThinkingLevel }

export class GeminiConfigError extends Error {}

export function readGeminiConfig(env: NodeJS.ProcessEnv = process.env): GeminiConfig {
  const apiKey = env.GEMINI_API_KEY?.trim()
  if (!apiKey) {
    throw new GeminiConfigError('La lectura con IA no está configurada: falta GEMINI_API_KEY en el servidor.')
  }
  return {
    apiKey,
    models: resolveModelChain(env.GEMINI_MODEL, env.GEMINI_FALLBACK_MODELS),
    thinkingLevel: parseThinkingLevel(env.GEMINI_THINKING_LEVEL),
  }
}
