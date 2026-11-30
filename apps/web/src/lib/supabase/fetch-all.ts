// Lee todas las filas de una consulta paginando de 1000 en 1000 (PostgREST corta cada respuesta a 1000 filas).
// Funciona con cualquier consulta que acepte .range(from, to); la consulta debe tener un orden estable.

export type PageResult<T> = { data: T[] | null; error: { message: string } | null }

export const FETCH_PAGE_SIZE = 1000

export async function fetchAll<T>(load: (from: number, to: number) => PromiseLike<PageResult<T>>): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += FETCH_PAGE_SIZE) {
    const { data, error } = await load(from, from + FETCH_PAGE_SIZE - 1)
    if (error) throw new Error(`No se pudieron cargar los datos: ${error.message}`)
    const chunk = data ?? []
    out.push(...chunk)
    if (chunk.length < FETCH_PAGE_SIZE) break
  }
  return out
}
