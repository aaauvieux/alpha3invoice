import { describe, expect, it } from 'vitest'
import { DEFAULT_SHARE_DAYS, parseShareDays, shareDaysToSeconds } from './days'
import { buildMailtoUrl, buildShareMessage, buildWhatsAppUrl, invoiceSubject } from './message'

const expires = new Date(2026, 11, 29) // 29 de diciembre de 2026 (calendario local)

const base = {
  customerName: 'Cliente Demo SA',
  fullNumber: 'F2026-0001',
  total: 259.5,
  url: 'https://example.supabase.co/storage/v1/object/sign/app-documents/x.pdf?token=abc',
  expiresAt: expires,
  companyName: 'Acme Servicios SL',
}

describe('buildShareMessage', () => {
  it('construye el texto completo con cliente, número, importe, enlace, fecha y empresa', () => {
    expect(buildShareMessage(base)).toBe(
      `Hola Cliente Demo SA, te envío la factura F2026-0001 por importe de 259,50 €. Puedes descargarla aquí: ${base.url} (disponible hasta 29 de diciembre de 2026). Un saludo, Acme Servicios SL.`
    )
  })

  it('formatea el importe en euros con coma decimal', () => {
    expect(buildShareMessage({ ...base, total: 12345.5 })).toContain('12.345,50 €')
  })

  it('usa un saludo genérico si no hay nombre de cliente', () => {
    expect(buildShareMessage({ ...base, customerName: null })).toMatch(/^Hola, te envío/)
    expect(buildShareMessage({ ...base, customerName: '   ' })).toMatch(/^Hola, te envío/)
  })

  it('omite la fecha de validez cuando el enlace no caduca (histórica externa)', () => {
    const message = buildShareMessage({ ...base, expiresAt: null })
    expect(message).not.toContain('disponible hasta')
    expect(message).toContain(`Puedes descargarla aquí: ${base.url}.`)
  })

  it('no deja dobles espacios', () => {
    expect(buildShareMessage({ ...base, customerName: null })).not.toMatch(/ {2}/)
  })
})

describe('buildWhatsAppUrl', () => {
  it('codifica el mensaje completo en el parámetro text', () => {
    const message = 'Hola & adiós? 100% ñ'
    const url = buildWhatsAppUrl(message)
    expect(url.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(url.split('text=')[1] ?? '')).toBe(message)
  })

  it('codifica saltos de línea y caracteres especiales del enlace', () => {
    const url = buildWhatsAppUrl(`línea 1\nhttps://x.example/?a=1&b=2`)
    expect(url).not.toContain('\n')
    expect(url).toContain('%0A')
    expect(url).toContain('%26')
  })
})

describe('buildMailtoUrl', () => {
  it('incluye destinatario, asunto y cuerpo codificados', () => {
    const url = buildMailtoUrl({ to: 'cliente@example.com', subject: invoiceSubject('F2026-0001'), body: 'Hola ñ & ?' })
    expect(url.startsWith('mailto:cliente@example.com?subject=')).toBe(true)
    expect(url).toContain('subject=Factura%20F2026-0001')
    expect(url).toContain(`body=${encodeURIComponent('Hola ñ & ?')}`)
  })

  it('sin destinatario deja el campo vacío', () => {
    expect(buildMailtoUrl({ to: null, subject: 's', body: 'b' })).toMatch(/^mailto:\?subject=/)
    expect(buildMailtoUrl({ to: '  ', subject: 's', body: 'b' })).toMatch(/^mailto:\?subject=/)
  })
})

describe('invoiceSubject', () => {
  it('antepone "Factura" al número', () => {
    expect(invoiceSubject('F2026-0007')).toBe('Factura F2026-0007')
  })
})

describe('parseShareDays', () => {
  it.each([
    [7, 7],
    [30, 30],
    [90, 90],
    ['7', 7],
    ['90', 90],
  ])('acepta %s', (input, expected) => {
    expect(parseShareDays(input)).toBe(expected)
  })

  it('usa 30 días por defecto si no se indica', () => {
    expect(parseShareDays(undefined)).toBe(DEFAULT_SHARE_DAYS)
    expect(parseShareDays(null)).toBe(30)
    expect(parseShareDays('')).toBe(30)
  })

  it.each([0, 1, 8, 31, 365, -7, 7.5, '15', 'abc', '7 ', true, {}, []])('rechaza %j', (input) => {
    expect(parseShareDays(input)).toBeNull()
  })

  it('convierte días a segundos', () => {
    expect(shareDaysToSeconds(7)).toBe(604800)
    expect(shareDaysToSeconds(30)).toBe(2592000)
  })
})
