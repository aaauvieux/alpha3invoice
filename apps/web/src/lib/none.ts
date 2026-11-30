// Opción "vacía" de los desplegables. shadcn Select no admite valor vacío, así que la opción usa este centinela.
// Los esquemas de Zod lo convierten a vacío/null antes de validar (ver noneToNull y clearNoneFields).
export const NONE_VALUE = '__none__'

// Valor de formulario -> null si es vacío o el centinela; si no, el valor tal cual.
export function noneToNull(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null
  return value === '' || value === NONE_VALUE ? null : value
}

// Copia del objeto con los campos indicados normalizados (centinela -> cadena vacía).
export function clearNoneFields(input: unknown, keys: readonly string[]): unknown {
  if (typeof input !== 'object' || input === null) return input
  const copy: Record<string, unknown> = { ...(input as Record<string, unknown>) }
  for (const key of keys) {
    if (copy[key] === NONE_VALUE) copy[key] = ''
  }
  return copy
}
