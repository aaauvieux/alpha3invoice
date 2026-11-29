// Cálculo de precios para la vista previa y la ficha. Redondeo a 2 decimales.

// Redondeo a 2 decimales, half-up. Epsilon evita errores de coma flotante (1.005 -> 1.01).
export function round2(value: number): number {
  const sign = value < 0 ? -1 : 1
  return (sign * Math.round((Math.abs(value) + Number.EPSILON) * 100)) / 100
}

export type PriceInput = {
  unitPrice: number
  discountPct: number
  vatRate: number
}

export type PricePreview = {
  // Precio unitario neto tras el descuento, sin IVA.
  netPrice: number
  // Precio unitario tras el descuento, con IVA.
  grossPrice: number
  // Precio base con IVA, sin descuento (para el listado).
  grossWithoutDiscount: number
}

// El IVA se aplica sobre el precio ya descontado. El bruto se calcula desde el valor
// sin redondear para no acumular dos redondeos.
export function previewPrices({ unitPrice, discountPct, vatRate }: PriceInput): PricePreview {
  const discounted = unitPrice * (1 - discountPct / 100)
  return {
    netPrice: round2(discounted),
    grossPrice: round2(discounted * (1 + vatRate / 100)),
    grossWithoutDiscount: round2(unitPrice * (1 + vatRate / 100)),
  }
}
