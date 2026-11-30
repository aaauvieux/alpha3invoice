// Geometría de página y conversiones. Puro, sin dependencias.

export const A4_WIDTH_PT = 595.28
export const A4_HEIGHT_PT = 841.89
export const A4_RATIO = A4_HEIGHT_PT / A4_WIDTH_PT // ~1.4142
export const RATIO_TOLERANCE = 0.03

const PT_PER_MM = 2.83465

export function mmToPt(mm: number): number {
  return mm * PT_PER_MM
}

// True si la proporción alto/ancho se aleja de A4 más de la tolerancia (3 %).
export function aspectRatioDiffersFromA4(width: number, height: number): boolean {
  if (width <= 0 || height <= 0) return true
  const ratio = height / width
  return Math.abs(ratio / A4_RATIO - 1) > RATIO_TOLERANCE
}
