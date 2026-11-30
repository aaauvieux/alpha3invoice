import { describe, expect, it } from 'vitest'
import { balanceSentence, buildStatementMessage, statementSubject } from './message'

describe('mensaje del estado de cuenta', () => {
  it('saldo pendiente, a favor o sin saldo', () => {
    expect(balanceSentence(250)).toMatch(/^Saldo pendiente: 250,00\s*€\.$/)
    expect(balanceSentence(-12.5)).toMatch(/^Saldo a favor: 12,50\s*€\.$/)
    expect(balanceSentence(0)).toBe('No tienes saldo pendiente.')
  })

  it('mensaje completo con enlace y caducidad', () => {
    const text = buildStatementMessage({
      customerName: 'Cliente Demo SA',
      generatedOn: '30/11/2026',
      closing: 250,
      url: 'https://example.test/estado.pdf',
      expiresText: '29/12/2026 10:00',
      companyName: 'Acme Servicios SL',
    })
    expect(text.startsWith('Hola Cliente Demo SA, te envío tu estado de cuenta a 30/11/2026.')).toBe(true)
    expect(text).toContain('Saldo pendiente: 250,00')
    expect(text).toContain('https://example.test/estado.pdf (disponible hasta 29/12/2026 10:00).')
    expect(text.endsWith('Un saludo, Acme Servicios SL.')).toBe(true)
  })

  it('sin nombre de cliente usa saludo genérico y sin caducidad omite el aviso', () => {
    const text = buildStatementMessage({
      customerName: null,
      generatedOn: '30/11/2026',
      closing: 0,
      url: 'https://example.test/x.pdf',
      expiresText: null,
      companyName: 'Acme',
    })
    expect(text.startsWith('Hola, te envío')).toBe(true)
    expect(text).not.toContain('disponible hasta')
  })

  it('asunto', () => {
    expect(statementSubject('30/11/2026')).toBe('Estado de cuenta a 30/11/2026')
  })
})
