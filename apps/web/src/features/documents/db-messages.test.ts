import { describe, expect, it } from 'vitest'
import { matchKnownDbMessage } from './db-messages'

const KNOWN = ['La factura no tiene líneas.', 'El cliente no tiene NIF.']

describe('matchKnownDbMessage', () => {
  it('devuelve el mensaje de la BD cuando coincide exactamente', () => {
    expect(matchKnownDbMessage('La factura no tiene líneas.', KNOWN)).toBe('La factura no tiene líneas.')
  })

  it('devuelve el mensaje completo cuando el texto conocido aparece dentro', () => {
    expect(matchKnownDbMessage('ERROR: El cliente no tiene NIF. (code P0001)', KNOWN)).toBe(
      'ERROR: El cliente no tiene NIF. (code P0001)'
    )
  })

  it('recorta espacios sobrantes', () => {
    expect(matchKnownDbMessage('  La factura no tiene líneas.  ', KNOWN)).toBe('La factura no tiene líneas.')
  })

  it('devuelve null si ningún texto conocido aparece', () => {
    expect(matchKnownDbMessage('duplicate key value violates unique constraint', KNOWN)).toBeNull()
  })

  it('devuelve null sin mensaje', () => {
    expect(matchKnownDbMessage(undefined, KNOWN)).toBeNull()
    expect(matchKnownDbMessage('   ', KNOWN)).toBeNull()
  })

  it('con lista vacía nunca coincide', () => {
    expect(matchKnownDbMessage('La factura no tiene líneas.', [])).toBeNull()
  })

  it('ignora textos conocidos vacíos', () => {
    expect(matchKnownDbMessage('cualquier cosa', [''])).toBeNull()
  })
})
