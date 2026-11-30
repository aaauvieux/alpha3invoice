// Mensajes de error de los triggers y de la RPC issue_document que ya son texto en español
// para el usuario. Si el error de la BD contiene uno de estos textos, se muestra tal cual.
// Si no coincide con ninguno, se usa la traducción por palabras clave de actions.ts.
//
// TODO: rellenar con los textos exactos de la base de datos.
export const KNOWN_DB_MESSAGES: readonly string[] = []

// Devuelve el mensaje de la BD (sin espacios sobrantes) si contiene un texto conocido,
// o null si no hay coincidencia.
export function matchKnownDbMessage(
  message: string | null | undefined,
  known: readonly string[] = KNOWN_DB_MESSAGES
): string | null {
  const text = message?.trim()
  if (!text) return null
  return known.some((candidate) => candidate !== '' && text.includes(candidate)) ? text : null
}
