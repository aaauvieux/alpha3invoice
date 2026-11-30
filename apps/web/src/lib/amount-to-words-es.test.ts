import { describe, expect, it } from 'vitest'
import { amountToWordsEs, cardinalEs } from './amount-to-words-es'

describe('amountToWordsEs', () => {
  it('cero, uno y apócope', () => {
    expect(amountToWordsEs(0)).toBe('cero euros')
    expect(amountToWordsEs(1)).toBe('un euro')
    expect(amountToWordsEs(21)).toBe('veintiún euros')
    expect(amountToWordsEs(31)).toBe('treinta y un euros')
    expect(amountToWordsEs(101)).toBe('ciento un euros')
  })

  it('centenas y miles', () => {
    expect(amountToWordsEs(100)).toBe('cien euros')
    expect(amountToWordsEs(1000)).toBe('mil euros')
    expect(amountToWordsEs(1210.5)).toBe('mil doscientos diez euros con cincuenta céntimos')
    expect(amountToWordsEs(2000)).toBe('dos mil euros')
  })

  it('millones, con "de" sólo en el millón exacto', () => {
    expect(amountToWordsEs(1_000_000)).toBe('un millón de euros')
    expect(amountToWordsEs(999_999)).toBe('novecientos noventa y nueve mil novecientos noventa y nueve euros')
    expect(amountToWordsEs(2_000_000)).toBe('dos millones de euros')
    expect(amountToWordsEs(1_000_001)).toBe('un millón un euros')
  })

  it('céntimos: singular y plural', () => {
    expect(amountToWordsEs(0.01)).toBe('cero euros con un céntimo')
    expect(amountToWordsEs(0.5)).toBe('cero euros con cincuenta céntimos')
    expect(amountToWordsEs(21.21)).toBe('veintiún euros con veintiún céntimos')
  })

  it('redondea los céntimos sin error de coma flotante', () => {
    expect(amountToWordsEs(0.1 + 0.2)).toBe('cero euros con treinta céntimos')
    expect(amountToWordsEs(1.005)).toBe('un euro')
  })

  it('rechaza importes negativos', () => {
    expect(() => amountToWordsEs(-1)).toThrow()
  })
})

describe('cardinalEs', () => {
  it('números redondos y compuestos', () => {
    expect(cardinalEs(16)).toBe('dieciséis')
    expect(cardinalEs(45)).toBe('cuarenta y cinco')
    expect(cardinalEs(999)).toBe('novecientos noventa y nueve')
  })
})
