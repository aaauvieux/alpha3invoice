import { describe, expect, it } from 'vitest'
import { A4_HEIGHT_PT, A4_RATIO, A4_WIDTH_PT, aspectRatioDiffersFromA4, mmToPt } from './geometry'

describe('mmToPt', () => {
  it('convierte milímetros a puntos PDF', () => {
    expect(mmToPt(20)).toBeCloseTo(56.69, 2)
    expect(mmToPt(15)).toBeCloseTo(42.52, 2)
    expect(mmToPt(0)).toBe(0)
  })

  it('A4 en mm equivale a las dimensiones en puntos', () => {
    expect(mmToPt(210)).toBeCloseTo(A4_WIDTH_PT, 1)
    expect(mmToPt(297)).toBeCloseTo(A4_HEIGHT_PT, 1)
  })
})

describe('aspectRatioDiffersFromA4', () => {
  it('no avisa con la proporción exacta de A4', () => {
    expect(aspectRatioDiffersFromA4(2480, 3508)).toBe(false)
    expect(aspectRatioDiffersFromA4(1000, Math.round(1000 * A4_RATIO))).toBe(false)
  })

  it('tolera hasta un 3 % de desviación', () => {
    // 2% más alta que A4
    expect(aspectRatioDiffersFromA4(1000, Math.round(1000 * A4_RATIO * 1.02))).toBe(false)
  })

  it('avisa a partir de un 3 % de desviación', () => {
    // 5% más alta que A4
    expect(aspectRatioDiffersFromA4(1000, Math.round(1000 * A4_RATIO * 1.05))).toBe(true)
    // apaisada (16:9)
    expect(aspectRatioDiffersFromA4(1920, 1080)).toBe(true)
  })

  it('avisa con dimensiones no válidas', () => {
    expect(aspectRatioDiffersFromA4(0, 100)).toBe(true)
    expect(aspectRatioDiffersFromA4(100, -1)).toBe(true)
  })
})
