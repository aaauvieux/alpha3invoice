import { describe, expect, it } from 'vitest'
import { supplierStatementCsv, supplierStatementSummary, toSupplierStatementLines, type SupplierStatementRpcRow } from './statement'

const rows: SupplierStatementRpcRow[] = [
  { row_type: 'opening', sort_key: 0, movement_date: '2026-01-01', number: null, description: 'Saldo anterior', invoice_amount: null, payment_amount: null, balance: 100, expense_id: null, payment_id: null },
  { row_type: 'expense', sort_key: 1, movement_date: '2026-02-03', number: 'F-1', description: 'Factura F-1', invoice_amount: 121, payment_amount: null, balance: 221, expense_id: 'e1', payment_id: null },
  { row_type: 'payment', sort_key: 2, movement_date: '2026-02-10', number: 'PG2026-0001', description: 'Pago', invoice_amount: null, payment_amount: 150, balance: 71, expense_id: null, payment_id: 'p1' },
]

describe('toSupplierStatementLines', () => {
  it('clasifica las filas y mantiene el saldo acumulado', () => {
    const lines = toSupplierStatementLines(rows)
    expect(lines.map((l) => l.kind)).toEqual(['opening', 'invoice', 'payment'])
    expect(lines[2]).toMatchObject({ payment: 150, balance: 71, paymentId: 'p1' })
  })
})

describe('supplierStatementSummary', () => {
  it('totales del periodo: facturado, pagado y saldo final', () => {
    expect(supplierStatementSummary(toSupplierStatementLines(rows))).toEqual({ opening: 100, invoiced: 121, paid: 150, closing: 71 })
  })
})

describe('supplierStatementCsv', () => {
  it('cabecera en español, importes con coma y fechas dd/mm/aaaa', () => {
    const csv = supplierStatementCsv(toSupplierStatementLines(rows))
    const lines = csv.replace(/^﻿/, '').trimEnd().split('\r\n')
    expect(lines[0]).toBe('Fecha;Documento;Concepto;Factura;Pago;Saldo')
    expect(lines[2]).toBe('03/02/2026;F-1;Factura F-1;121,00;;221,00')
    expect(lines[3]).toBe('10/02/2026;PG2026-0001;Pago;;150,00;71,00')
  })
})

describe('clasificación exacta de row_type', () => {
  const base = { sort_key: 0, movement_date: null, number: null, description: 'x', invoice_amount: null, payment_amount: null, balance: 0, expense_id: null, payment_id: null }

  it('solo acepta opening, expense y payment exactos', () => {
    for (const rowType of ['opening', 'expense', 'payment']) {
      expect(() => toSupplierStatementLines([{ ...base, row_type: rowType }])).not.toThrow()
    }
  })

  it('rechaza variantes y tipos desconocidos en vez de adivinarlos', () => {
    for (const rowType of ['expenses', 'payments', 'opening_balance', 'invoice', 'pay', 'EXPENSE', '']) {
      expect(() => toSupplierStatementLines([{ ...base, row_type: rowType }])).toThrow(/desconocido/)
    }
  })
})
