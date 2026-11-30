// Cadena de modelos de Gemini: primario y respaldos. Funciones puras (sin acceso al entorno).

export const DEFAULT_PRIMARY_MODEL = 'gemini-2.5-flash'
const DEFAULT_FALLBACK_MODELS = ['gemini-2.5-flash']

// GEMINI_MODEL: primario. GEMINI_FALLBACK_MODELS: lista separada por comas.
// Sin variable de respaldos se usa el predeterminado; una variable definida vacía significa "sin respaldos".
// Se recortan espacios, se eliminan vacíos y duplicados, y el primario nunca aparece dos veces.
export function resolveModelChain(primaryEnv: string | undefined, fallbackEnv: string | undefined): string[] {
  const primary = primaryEnv?.trim() || DEFAULT_PRIMARY_MODEL
  const candidates = fallbackEnv === undefined ? DEFAULT_FALLBACK_MODELS : fallbackEnv.split(',')
  const chain = [primary]
  for (const candidate of candidates) {
    const model = candidate.trim()
    if (model && !chain.includes(model)) chain.push(model)
  }
  return chain
}
