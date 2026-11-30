import { describe, expect, it } from 'vitest'
import { asExpensePaymentStatus } from './payment-status'

describe('asExpensePaymentStatus', () => {
  it('acepta exactamente los cuatro estados de la base de datos', () => {
    expect(asExpensePaymentStatus('paid')).toBe('paid')
    expect(asExpensePaymentStatus('overdue')).toBe('overdue')
    expect(asExpensePaymentStatus('partial')).toBe('partial')
    expect(asExpensePaymentStatus('pending')).toBe('pending')
  })

  it('no acepta variantes ni vacíos', () => {
    expect(asExpensePaymentStatus('PAID')).toBeNull()
    expect(asExpensePaymentStatus('paid ')).toBeNull()
    expect(asExpensePaymentStatus('unpaid')).toBeNull()
    expect(asExpensePaymentStatus('')).toBeNull()
    expect(asExpensePaymentStatus(null)).toBeNull()
    expect(asExpensePaymentStatus(undefined)).toBeNull()
  })
})
