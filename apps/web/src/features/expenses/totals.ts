// Totales de un gasto en céntimos enteros (sin errores de coma flotante). Funciones puras.

export type TaxLineAmounts = {
  base: number
  vatAmount: number
  surchargeAmount: number
}

export const cents = (amount: number): number => Math.round(amount * 100)
export const fromCents = (value: number): number => Math.round(value) / 100

// Suma de bases, cuotas de IVA y recargos, en céntimos.
export function sumLines(lines: readonly TaxLineAmounts[]) {
  return lines.reduce(
    (acc, line) => ({
      base: acc.base + cents(line.base),
      vat: acc.vat + cents(line.vatAmount),
      surcharge: acc.surcharge + cents(line.surchargeAmount),
    }),
    { base: 0, vat: 0, surcharge: 0 }
  )
}

// Total que deberían sumar las líneas menos la retención (lo que se paga al proveedor).
export function computedTotal(lines: readonly TaxLineAmounts[], irpfAmount: number): number {
  const sums = sumLines(lines)
  return fromCents(sums.base + sums.vat + sums.surcharge - cents(irpfAmount))
}

// Compara el total introducido con el calculado. Tolerancia de un céntimo por redondeos.
export function totalMatches(total: number, lines: readonly TaxLineAmounts[], irpfAmount: number): boolean {
  return Math.abs(cents(total) - cents(computedTotal(lines, irpfAmount))) <= 1
}
