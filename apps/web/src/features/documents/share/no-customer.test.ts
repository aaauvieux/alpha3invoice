import { describe, expect, it } from 'vitest'
import { buildMailtoUrl, buildShareMessage } from './message'

const base = {
  fullNumber: 'S2026-0001',
  total: 121,
  url: 'https://example.invalid/f',
  expiresAt: null,
  companyName: 'Comercio Demo SL',
}

describe('compartir factura sin cliente', () => {
  it('el saludo es "Hola," cuando no hay nombre de cliente', () => {
    expect(buildShareMessage({ ...base, customerName: null })).toMatch(/^Hola,/)
    expect(buildShareMessage({ ...base, customerName: '   ' })).toMatch(/^Hola,/)
  })

  it('con cliente se saluda por su nombre', () => {
    expect(buildShareMessage({ ...base, customerName: 'Ana Pérez' })).toMatch(/^Hola Ana Pérez,/)
  })

  it('el mailto queda sin destinatario cuando no hay email del cliente', () => {
    const url = buildMailtoUrl({ to: null, subject: 'Factura S2026-0001', body: 'x' })
    expect(url.startsWith('mailto:?')).toBe(true)
  })
})
