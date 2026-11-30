// Orquestación de la lectura IA de una factura: llamada a Gemini, normalización, validación y
// sugerencias (proveedor por NIF, categoría por nombre). Sin `server-only` para poder probarla;
// la app solo la usa a través de ai/index.ts.
import { extractWithGemini, GEMINI_USER_MESSAGE, GeminiError, type GeminiFetch, type LogEvent, type ThinkingLevel } from './gemini'
import { buildSystemPrompt, EXPENSE_RESPONSE_SCHEMA } from './schema'
import { parseExtraction, type ConfidenceKey, type Extraction } from './extraction'
import { validateExtraction } from './validate'
import { matchSupplierByNif } from './match'

export type ReadExpenseInput = {
  config: { apiKey: string; models: string[]; thinkingLevel: ThinkingLevel }
  file: { mimeType: string; bytes: Uint8Array }
  categories: { id: string; name: string }[]
  suppliers: { id: string; nif: string | null }[]
  fetchImpl?: GeminiFetch
  log?: (event: LogEvent) => void
}

export type ReadExpenseResult =
  | {
      ok: true
      extraction: Extraction
      warnings: string[]
      fields: ConfidenceKey[]
      supplierId: string | null
      categoryId: string | null
      // Modelo que produjo la lectura, si es un respaldo y cuántas llamadas hizo.
      model: string
      fallback: boolean
      attempts: number
    }
  | { ok: false; error: string }

const NOT_READABLE = 'No se ha podido leer la factura. Revisa los datos a mano.'

// Una lectura sin ningún dato útil no se considera correcta.
function hasUsefulData(extraction: Extraction): boolean {
  return Boolean(
    extraction.total !== null ||
      extraction.invoiceNumber ||
      extraction.issueDate ||
      extraction.supplier.nif ||
      extraction.supplier.legalName ||
      extraction.taxLines.length > 0
  )
}

function matchCategory(suggested: string | null, categories: { id: string; name: string }[]): string | null {
  if (!suggested) return null
  const wanted = suggested.trim().toLowerCase()
  return categories.find((category) => category.name.trim().toLowerCase() === wanted)?.id ?? null
}

export async function readExpenseDocument(input: ReadExpenseInput): Promise<ReadExpenseResult> {
  let result: Awaited<ReturnType<typeof extractWithGemini>>
  try {
    result = await extractWithGemini({
      apiKey: input.config.apiKey,
      models: input.config.models,
      systemPrompt: buildSystemPrompt(input.categories.map((category) => category.name)),
      responseSchema: EXPENSE_RESPONSE_SCHEMA,
      file: input.file,
      thinkingLevel: input.config.thinkingLevel,
      fetchImpl: input.fetchImpl,
      log: input.log,
    })
  } catch (error) {
    return { ok: false, error: error instanceof GeminiError ? error.message : GEMINI_USER_MESSAGE.unavailable }
  }

  const extraction = parseExtraction(result.data)
  if (!hasUsefulData(extraction)) return { ok: false, error: NOT_READABLE }

  const review = validateExtraction(extraction)
  return {
    ok: true,
    extraction,
    warnings: review.warnings,
    fields: review.fields,
    supplierId: matchSupplierByNif(extraction.supplier.nif, input.suppliers),
    categoryId: matchCategory(extraction.suggestedCategory, input.categories),
    model: result.model,
    fallback: result.model !== input.config.models[0],
    attempts: result.attempts,
  }
}
