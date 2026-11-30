import { describe, expect, it } from 'vitest'
import { attachmentPath, belongsToTenant, downloadFileName, mimeForAttachment } from './attachment'

const TENANT = '11111111-2222-4333-8444-555555555555'
const EXPENSE = '7f9c2b1e-3d4a-4c5b-8e6f-1a2b3c4d5e6f'

describe('attachmentPath', () => {
  it('sigue el patrón <tenant>/expenses/<año>/<gasto>.<ext>', () => {
    expect(attachmentPath(TENANT, 2026, EXPENSE, 'pdf')).toBe(`${TENANT}/expenses/2026/${EXPENSE}.pdf`)
  })
})

describe('mimeForAttachment', () => {
  it('reconoce los formatos admitidos y rechaza el resto', () => {
    expect(mimeForAttachment('x/expenses/2026/a.PDF')).toBe('application/pdf')
    expect(mimeForAttachment('x/expenses/2026/a.jpg')).toBe('image/jpeg')
    expect(mimeForAttachment('x/expenses/2026/a.heic')).toBeNull()
  })
})

describe('belongsToTenant', () => {
  it('solo acepta rutas bajo la carpeta de gastos del tenant', () => {
    expect(belongsToTenant(`${TENANT}/expenses/2026/a.pdf`, TENANT)).toBe(true)
    expect(belongsToTenant(`otro/expenses/2026/a.pdf`, TENANT)).toBe(false)
    expect(belongsToTenant(`${TENANT}/documents/a.pdf`, TENANT)).toBe(false)
  })
})

describe('downloadFileName', () => {
  it('añade la extensión real de la ruta aunque el nombre base no la tenga', () => {
    expect(downloadFileName('factura-2026-5107', `${TENANT}/expenses/2026/${EXPENSE}.pdf`)).toBe('factura-2026-5107.pdf')
    expect(downloadFileName('factura', `${TENANT}/expenses/2026/${EXPENSE}.JPG`)).toBe('factura.jpg')
  })

  it('quita caracteres no válidos en nombres de fichero y no deja el nombre vacío', () => {
    expect(downloadFileName('F/2026:001?*', `${TENANT}/expenses/2026/${EXPENSE}.pdf`)).toBe('F2026001.pdf')
    expect(downloadFileName('   ', `${TENANT}/expenses/2026/${EXPENSE}.png`)).toBe('factura.png')
  })
})
