import { describe, expect, it } from 'vitest'
import { INVOICE_TYPES_BY_KIND, KIND_LABEL, KIND_SERIES, requiresCustomer } from './kinds'
import { isRectificationCode, rectificationFor, rectifiesText, RECTIFICATION_OPTIONS, validateReason } from './rectification'

describe('tipos de documento', () => {
  it('cada tipo tiene etiqueta y serie propias', () => {
    expect(KIND_LABEL.credit_note).toBe('Rectificativa')
    expect(KIND_SERIES).toEqual({ invoice: 'F', credit_note: 'R', quote: 'P', delivery_note: 'A' })
  })

  it('los tipos de factura válidos dependen del tipo de documento', () => {
    expect(INVOICE_TYPES_BY_KIND.invoice).toEqual(['F1', 'F2'])
    expect(INVOICE_TYPES_BY_KIND.credit_note).toEqual(['R1', 'R2', 'R3', 'R4', 'R5'])
    expect(INVOICE_TYPES_BY_KIND.quote).toEqual([])
  })

  it('presupuesto y albarán exigen cliente; F2 y R5 no', () => {
    expect(requiresCustomer('quote', null)).toBe(true)
    expect(requiresCustomer('delivery_note', null)).toBe(true)
    expect(requiresCustomer('invoice', 'F1')).toBe(true)
    expect(requiresCustomer('invoice', 'F2')).toBe(false)
    expect(requiresCustomer('credit_note', 'R5')).toBe(false)
  })
})

describe('rectificación', () => {
  it('una factura F2 siempre se rectifica con R5', () => {
    expect(rectificationFor('F2', 'R1')).toBe('R5')
    expect(rectificationFor('F1', 'R2')).toBe('R2')
  })

  it('ofrece R1–R4 con ayuda en lenguaje llano', () => {
    expect(RECTIFICATION_OPTIONS.map((o) => o.value)).toEqual(['R1', 'R2', 'R3', 'R4'])
    for (const option of RECTIFICATION_OPTIONS) expect(option.help.length).toBeGreaterThan(20)
  })

  it('reconoce códigos válidos', () => {
    expect(isRectificationCode('R3')).toBe(true)
    expect(isRectificationCode('R6')).toBe(false)
  })

  it('el motivo es obligatorio y tiene límite de 500', () => {
    expect(validateReason('   ')).not.toBeNull()
    expect(validateReason('Error en el precio')).toBeNull()
    expect(validateReason('a'.repeat(501))).not.toBeNull()
    expect(validateReason('a'.repeat(500))).toBeNull()
  })

  it('texto de referencia de la rectificativa', () => {
    expect(rectifiesText('F2026-0001', '03/03/2026')).toBe('Rectifica la factura F2026-0001 de fecha 03/03/2026')
  })
})
