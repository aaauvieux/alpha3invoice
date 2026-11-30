// IVA soportado (gastos) y posición neta del periodo. Funciones puras, en céntimos.
// Solo cuenta el IVA deducible: un gasto con vat_deductible = false sale en el libro pero no en la liquidación.
import { fromCents, toCents } from './money'

export type InputVatFact = {
  expenseId: string
  // Trimestre 1–4 del gasto (fecha de emisión), o null si no tiene fecha.
  quarter: number | null
  vatRate: number | null
  base: number
  vatAmount: number
  deductible: boolean
}

export type InputVatRow = { rate: number; base: number; vat: number }

// Desglose de IVA soportado deducible por tipo.
export function inputVatByRate(facts: readonly InputVatFact[]): InputVatRow[] {
  const byRate = new Map<number, { base: number; vat: number }>()
  for (const fact of facts) {
    if (!fact.deductible || fact.vatRate === null) continue
    const current = byRate.get(fact.vatRate) ?? { base: 0, vat: 0 }
    byRate.set(fact.vatRate, { base: current.base + toCents(fact.base), vat: current.vat + toCents(fact.vatAmount) })
  }
  return [...byRate.entries()]
    .sort(([a], [b]) => a - b)
    .map(([rate, sums]) => ({ rate, base: fromCents(sums.base), vat: fromCents(sums.vat) }))
}

// IVA soportado deducible por trimestre (1–4).
export function inputVatByQuarter(facts: readonly InputVatFact[]): Record<number, number> {
  const out: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 }
  const cents: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 }
  for (const fact of facts) {
    if (!fact.deductible || fact.quarter === null || fact.quarter < 1 || fact.quarter > 4) continue
    cents[fact.quarter] += toCents(fact.vatAmount)
  }
  for (const quarter of [1, 2, 3, 4]) out[quarter] = fromCents(cents[quarter])
  return out
}

export function inputVatTotal(facts: readonly InputVatFact[]): number {
  return fromCents(facts.reduce((sum, fact) => (fact.deductible ? sum + toCents(fact.vatAmount) : sum), 0))
}

export type VatPosition = { amount: number; direction: 'ingresar' | 'compensar' | 'cero' }

// Repercutido − soportado deducible. Positivo: a ingresar. Negativo: a compensar en el siguiente periodo.
export function vatPosition(outputVat: number, deductibleInputVat: number): VatPosition {
  const net = toCents(outputVat) - toCents(deductibleInputVat)
  if (net === 0) return { amount: 0, direction: 'cero' }
  return net > 0 ? { amount: fromCents(net), direction: 'ingresar' } : { amount: fromCents(-net), direction: 'compensar' }
}
