import { describe, expect, it } from 'vitest'
import { bookCsv } from './expense-book-csv'
import { buildBook, type ExpenseFact } from './expense-aggregate'

const facts: ExpenseFact[] = [
  {
    id: '1',
    issueDate: '2026-01-10',
    supplierId: 's',
    supplierName: 'Papelería; SL',
    supplierNif: 'A58818501',
    invoiceNumber: 'F-1',
    categoryName: null,
    total: 121,
    vat: 21,
    deductible: true,
    rates: [{ vatRate: 21, base: 100, vat: 21 }],
  },
]

describe('bookCsv', () => {
  it('cabecera con una columna de base por tipo, fila de totales y punto y coma', () => {
    const lines = bookCsv(buildBook(facts)).replace(/^﻿/, '').trimEnd().split('\r\n')
    expect(lines[0]).toBe('Fecha;Nº factura;NIF proveedor;Proveedor;Base 21 %;Cuota IVA;Total;IVA deducible')
    expect(lines[1]).toBe('10/01/2026;F-1;A58818501;"Papelería; SL";100,00;21,00;121,00;Sí')
    expect(lines[2]).toBe(';;;Totales;100,00;21,00;121,00;')
  })
})
