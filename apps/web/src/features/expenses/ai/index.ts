// Punto de entrada único de la lectura IA para la app. Solo servidor: la clave de Gemini nunca
// llega al navegador. Los demás módulos de ai/ solo se importan desde aquí.
import 'server-only'
import { GeminiConfigError, readGeminiConfig } from './config'
import { readExpenseDocument, type ReadExpenseResult } from './read'

export type { ReadExpenseResult } from './read'
// Coherencia de una lectura guardada (puro): la app lo usa desde aquí, igual que la lectura.
export { validateExtraction } from './validate'

export async function readExpenseWithAi(input: {
  file: { mimeType: string; bytes: Uint8Array }
  categories: { id: string; name: string }[]
  suppliers: { id: string; nif: string | null }[]
}): Promise<ReadExpenseResult> {
  let config: ReturnType<typeof readGeminiConfig>
  try {
    config = readGeminiConfig()
  } catch (error) {
    if (error instanceof GeminiConfigError) return { ok: false, error: error.message }
    throw error
  }
  return readExpenseDocument({ ...input, config })
}
