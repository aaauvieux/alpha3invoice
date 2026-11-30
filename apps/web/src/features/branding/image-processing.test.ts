import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { detectImageFormat } from '../documents/pdf/image-format'
import { processBackground, processLogo } from './image-processing'

async function pngOf(width: number, height: number, alpha: boolean): Promise<Uint8Array> {
  const channels = alpha ? 4 : 3
  const background = alpha ? { r: 200, g: 30, b: 30, alpha: 0.5 } : { r: 200, g: 30, b: 30 }
  const buffer = await sharp({ create: { width, height, channels, background } })
    .png()
    .toBuffer()
  return new Uint8Array(buffer)
}

describe('processBackground', () => {
  it('devuelve JPEG ajustado dentro de 2480×3508', async () => {
    const result = await processBackground(await pngOf(4960, 7016, false))
    expect(result.format).toBe('jpg')
    expect(detectImageFormat(new Uint8Array(result.data))).toBe('jpg')
    expect(result.width).toBeLessThanOrEqual(2480)
    expect(result.height).toBeLessThanOrEqual(3508)
  })

  it('no amplía imágenes pequeñas', async () => {
    const result = await processBackground(await pngOf(210, 297, false))
    expect(result.width).toBe(210)
    expect(result.height).toBe(297)
    expect(result.aspectWarning).toBe(false)
  })

  it('avisa cuando la proporción no es A4', async () => {
    const result = await processBackground(await pngOf(400, 200, false))
    expect(result.aspectWarning).toBe(true)
  })
})

describe('processLogo', () => {
  it('conserva PNG cuando la imagen tiene transparencia', async () => {
    const result = await processLogo(await pngOf(300, 100, true))
    expect(result.format).toBe('png')
    expect(detectImageFormat(new Uint8Array(result.data))).toBe('png')
  })

  it('usa JPEG cuando no hay transparencia', async () => {
    const result = await processLogo(await pngOf(300, 100, false))
    expect(result.format).toBe('jpg')
    expect(detectImageFormat(new Uint8Array(result.data))).toBe('jpg')
  })

  it('ajusta el logo dentro de 1000×1200', async () => {
    const result = await processLogo(await pngOf(3000, 3000, false))
    expect(result.width).toBeLessThanOrEqual(1000)
    expect(result.height).toBeLessThanOrEqual(1200)
  })
})
