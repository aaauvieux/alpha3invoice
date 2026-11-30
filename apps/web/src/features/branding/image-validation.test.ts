import { describe, expect, it } from 'vitest'
import { MAX_UPLOAD_BYTES, validateUpload } from './image-validation'

const PNG_HEADER = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const JPEG_HEADER = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])

function withBytes(header: Uint8Array, size = header.byteLength): Uint8Array {
  const out = new Uint8Array(size)
  out.set(header.subarray(0, Math.min(header.byteLength, size)))
  return out
}

describe('validateUpload', () => {
  it('acepta PNG con MIME coherente', () => {
    expect(validateUpload(withBytes(PNG_HEADER, 100), 'image/png')).toEqual({ ok: true, format: 'png' })
  })

  it('acepta JPEG con MIME coherente, ignorando mayúsculas y parámetros', () => {
    expect(validateUpload(withBytes(JPEG_HEADER, 100), 'IMAGE/JPEG; charset=binary')).toEqual({ ok: true, format: 'jpg' })
  })

  it('acepta cuando el navegador no declara MIME', () => {
    expect(validateUpload(withBytes(JPEG_HEADER, 100), '')).toEqual({ ok: true, format: 'jpg' })
  })

  it('rechaza un MIME que no coincide con el contenido real', () => {
    const result = validateUpload(withBytes(PNG_HEADER, 100), 'image/jpeg')
    expect(result.ok).toBe(false)
  })

  it('rechaza formatos no admitidos aunque declaren imagen', () => {
    const gif = new TextEncoder().encode('GIF89a-------')
    expect(validateUpload(gif, 'image/gif').ok).toBe(false)
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')
    expect(validateUpload(svg, 'image/svg+xml').ok).toBe(false)
  })

  it('rechaza archivos vacíos', () => {
    expect(validateUpload(new Uint8Array([]), 'image/png').ok).toBe(false)
  })

  it('rechaza archivos por encima de 10 MB', () => {
    expect(MAX_UPLOAD_BYTES).toBe(10 * 1024 * 1024)
    const tooBig = withBytes(PNG_HEADER, MAX_UPLOAD_BYTES + 1)
    const result = validateUpload(tooBig, 'image/png')
    expect(result).toEqual({ ok: false, error: 'La imagen supera los 10 MB.' })
  })

  it('acepta exactamente 10 MB', () => {
    expect(validateUpload(withBytes(PNG_HEADER, MAX_UPLOAD_BYTES), 'image/png').ok).toBe(true)
  })
})
