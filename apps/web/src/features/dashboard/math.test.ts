import { describe, expect, it } from 'vitest'
import { changeRatio, shiftMonth } from './math'

describe('shiftMonth', () => {
  it('retrocede dentro del mismo año', () => {
    expect(shiftMonth('2026-11-29', -1)).toBe('2026-10')
    expect(shiftMonth('2026-11-29', 0)).toBe('2026-11')
  })

  it('cruza el cambio de año en ambos sentidos', () => {
    expect(shiftMonth('2026-01-15', -1)).toBe('2025-12')
    expect(shiftMonth('2026-01-15', -11)).toBe('2025-02')
    expect(shiftMonth('2026-12-01', 1)).toBe('2027-01')
  })

  it('no depende de la zona horaria: sólo usa el texto de la fecha', () => {
    // Un día a final de mes no debe cambiar de mes al interpretarse.
    expect(shiftMonth('2026-03-31', -1)).toBe('2026-02')
    expect(shiftMonth('2026-03-01', -1)).toBe('2026-02')
  })
})

describe('changeRatio', () => {
  it('calcula la variación relativa', () => {
    expect(changeRatio(125, 100)).toBeCloseTo(0.25, 10)
    expect(changeRatio(80, 100)).toBeCloseTo(-0.2, 10)
  })

  it('devuelve null sin base previa', () => {
    expect(changeRatio(100, 0)).toBeNull()
    expect(changeRatio(0, 0)).toBeNull()
  })

  it('una caída a cero es -100 %', () => {
    expect(changeRatio(0, 50)).toBe(-1)
  })
})
