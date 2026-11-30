// Esquema y reglas de nombre de las categorías de gasto. Funciones puras (cliente y servidor).
import * as z from 'zod'

const EXPENSE_CATEGORY_NAME_MAX = 60

export const expenseCategorySchema = z.object({
  name: z
    .string({ error: 'Escribe un nombre para la categoría.' })
    .trim()
    .min(2, 'Debe tener al menos 2 caracteres.')
    .max(EXPENSE_CATEGORY_NAME_MAX, `Máximo ${EXPENSE_CATEGORY_NAME_MAX} caracteres.`),
})

// Los nombres no distinguen mayúsculas ni espacios sobrantes.
export function sameCategoryName(a: string, b: string): boolean {
  return a.trim().replace(/\s+/g, ' ').toLowerCase() === b.trim().replace(/\s+/g, ' ').toLowerCase()
}
