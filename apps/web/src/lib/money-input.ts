// Importes en formularios: se edita el texto tal cual y al salir del campo se formatea en es-ES.
// El formato nunca redondea datos: admite entre `min` y `max` decimales (precios: hasta 4).
import { parseDecimal } from './parse-decimal'

export type BlurFormat = { min?: number; max?: number }

// "1234,5" -> "1234,50" (a partir de cuatro cifras, es-ES no agrupa con punto, como indica la RAE).
// Si no es un número válido se devuelve el texto original para que el usuario lo corrija.
export function formatMoneyOnBlur(raw: string, { min = 2, max = 4 }: BlurFormat = {}): string {
  const parsed = parseDecimal(raw)
  if (!parsed.ok) return raw
  return parsed.value.toLocaleString('es-ES', { minimumFractionDigits: min, maximumFractionDigits: Math.max(min, max) })
}
