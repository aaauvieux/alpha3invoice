// Diff entre las líneas guardadas y las enviadas por el editor.
// Las líneas se identifican por id; las nuevas llegan con id = null.
//
// Orden de escritura (para no violar una posible unicidad de position):
//   1. borrar las líneas eliminadas
//   2. mover las existentes a una posición temporal alta
//   3. fijar la posición definitiva y los datos de las existentes
//   4. insertar las nuevas

export const TEMP_POSITION_OFFSET = 100_000

export type IncomingLine = { id: string | null }

export type LineDiff = {
  remove: string[]
  // Índice de la línea en el documento (posición final = índice + 1)
  update: { id: string; index: number }[]
  insert: { index: number }[]
}

export function diffLines(existingIds: readonly string[], incoming: readonly IncomingLine[]): LineDiff {
  const existing = new Set(existingIds)
  const kept = new Set<string>()
  const update: LineDiff['update'] = []
  const insert: LineDiff['insert'] = []

  incoming.forEach((line, index) => {
    if (line.id !== null && existing.has(line.id) && !kept.has(line.id)) {
      kept.add(line.id)
      update.push({ id: line.id, index })
    } else {
      // Id desconocido, duplicado o nulo: se trata como línea nueva.
      insert.push({ index })
    }
  })

  const remove = existingIds.filter((id) => !kept.has(id))
  return { remove, update, insert }
}

export function tempPosition(index: number): number {
  return TEMP_POSITION_OFFSET + index + 1
}

export function finalPosition(index: number): number {
  return index + 1
}
