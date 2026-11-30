import { describe, expect, it } from 'vitest'
import { inputVatByQuarter, inputVatByRate, inputVatTotal, vatPosition, type InputVatFact } from './input-vat'

const facts: InputVatFact[] = [
  { expenseId: 'e1', quarter: 1, vatRate: 21, base: 100, vatAmount: 21, deductible: true },
  { expenseId: 'e2', quarter: 1, vatRate: 21, base: 0.1, vatAmount: 0.02, deductible: true },
  { expenseId: 'e3', quarter: 2, vatRate: 10, base: 200, vatAmount: 20, deductible: true },
  { expenseId: 'e4', quarter: 2, vatRate: 21, base: 500, vatAmount: 105, deductible: false },
  { expenseId: 'e5', quarter: null, vatRate: null, base: 30, vatAmount: 0, deductible: true },
]

describe('IVA soportado deducible', () => {
  it('agrupa por tipo y excluye lo no deducible', () => {
    expect(inputVatByRate(facts)).toEqual([
      { rate: 10, base: 200, vat: 20 },
      { rate: 21, base: 100.1, vat: 21.02 },
    ])
  })

  it('por trimestre suma solo lo deducible con fecha', () => {
    expect(inputVatByQuarter(facts)).toEqual({ 1: 21.02, 2: 20, 3: 0, 4: 0 })
  })

  it('total deducible en céntimos', () => {
    expect(inputVatTotal(facts)).toBe(41.02)
  })
})

describe('vatPosition: repercutido − soportado', () => {
  it('a ingresar cuando el repercutido supera al soportado', () => {
    expect(vatPosition(100, 40.5)).toEqual({ amount: 59.5, direction: 'ingresar' })
  })

  it('a compensar cuando el soportado supera al repercutido', () => {
    expect(vatPosition(10, 25.3)).toEqual({ amount: 15.3, direction: 'compensar' })
  })

  it('cero cuando se igualan (sin coma flotante)', () => {
    expect(vatPosition(0.3, 0.1 + 0.2)).toEqual({ amount: 0, direction: 'cero' })
  })
})
