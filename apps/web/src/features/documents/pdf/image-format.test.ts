import { describe, expect, it } from 'vitest'
import { detectImageFormat } from './image-format'

describe('detectImageFormat', () => {
  it('reconoce PNG por su firma', () => {
    expect(detectImageFormat(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]))).toBe('png')
  })

  it('reconoce JPEG por su firma', () => {
    expect(detectImageFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]))).toBe('jpg')
  })

  it('rechaza formatos no admitidos (SVG, GIF, WebP)', () => {
    expect(detectImageFormat(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull()
    expect(detectImageFormat(new TextEncoder().encode('GIF89a'))).toBeNull()
    expect(detectImageFormat(new TextEncoder().encode('RIFF....WEBP'))).toBeNull()
  })

  it('devuelve null con datos vacíos o truncados', () => {
    expect(detectImageFormat(new Uint8Array([]))).toBeNull()
    expect(detectImageFormat(new Uint8Array([0x89, 0x50]))).toBeNull()
  })
})
