import { describe, expect, it } from 'vitest'
import { EXPENSE_MAX_FILE_BYTES, validateExpenseUpload } from './file-validation'

describe('validación de ficheros de gasto', () => {
  it('acepta PDF y las imágenes admitidas, con su extensión', () => {
    expect(validateExpenseUpload({ name: 'f.pdf', type: 'application/pdf', size: 1000 })).toEqual({ ok: true, mime: 'application/pdf', extension: 'pdf' })
    expect(validateExpenseUpload({ name: 'foto.JPG', type: 'image/jpeg', size: 1000 })).toEqual({ ok: true, mime: 'image/jpeg', extension: 'jpg' })
    expect(validateExpenseUpload({ name: 'a.png', type: 'image/png', size: 1 })).toMatchObject({ ok: true, extension: 'png' })
    expect(validateExpenseUpload({ name: 'a.webp', type: 'image/webp', size: 1 })).toMatchObject({ ok: true, extension: 'webp' })
  })

  it('rechaza HEIC con indicación para exportar a JPG', () => {
    const result = validateExpenseUpload({ name: 'IMG_0001.HEIC', type: '', size: 1000 })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('JPG')
    expect(validateExpenseUpload({ name: 'x.bin', type: 'image/heic', size: 1 }).ok).toBe(false)
  })

  it('rechaza otros tipos, ficheros vacíos y más de 10 MB', () => {
    expect(validateExpenseUpload({ name: 'a.docx', type: 'application/msword', size: 10 }).ok).toBe(false)
    expect(validateExpenseUpload({ name: 'a.pdf', type: 'application/pdf', size: 0 }).ok).toBe(false)
    expect(validateExpenseUpload({ name: 'a.pdf', type: 'application/pdf', size: EXPENSE_MAX_FILE_BYTES + 1 }).ok).toBe(false)
    expect(validateExpenseUpload({ name: 'a.pdf', type: 'application/pdf', size: EXPENSE_MAX_FILE_BYTES }).ok).toBe(true)
  })
})

describe('validateExpenseUpload: tipo por extensión cuando el navegador no lo informa', () => {
  it('sin tipo o con octet-stream, decide por la extensión y conserva el MIME correcto', () => {
    expect(validateExpenseUpload({ name: 'factura.pdf', type: '', size: 100 })).toEqual({ ok: true, mime: 'application/pdf', extension: 'pdf' })
    expect(validateExpenseUpload({ name: 'foto.JPEG', type: 'application/octet-stream', size: 100 })).toEqual({ ok: true, mime: 'image/jpeg', extension: 'jpg' })
    expect(validateExpenseUpload({ name: 'scan.webp', type: '', size: 100 })).toEqual({ ok: true, mime: 'image/webp', extension: 'webp' })
  })

  it('un tipo declarado admitido manda sobre la extensión', () => {
    expect(validateExpenseUpload({ name: 'raro.txt', type: 'image/png', size: 100 })).toEqual({ ok: true, mime: 'image/png', extension: 'png' })
  })

  it('tipo genérico con extensión no admitida se rechaza', () => {
    expect(validateExpenseUpload({ name: 'notas.txt', type: '', size: 100 }).ok).toBe(false)
  })
})
