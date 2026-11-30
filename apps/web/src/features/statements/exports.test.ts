import { describe, expect, it } from 'vitest'
import { agingByCustomer, agingTotals, type AgingRow } from './aging'
import { agingCsv, ledgerCsv, periodFromParams } from './exports'
import { toStatementLines, type StatementRpcRow } from './statement'

const rpc = (partial: Partial<StatementRpcRow> & Pick<StatementRpcRow, 'row_type' | 'sort_key' | 'balance'>): StatementRpcRow => ({
  movement_date: '2026-03-09',
  document_id: '',
  payment_id: '',
  number: '',
  description: '',
  debit: 0,
  credit: 0,
  ...partial,
})

describe('CSV del estado de cuenta', () => {
  it('cabecera, saldo anterior sin fecha ni importes y fechas dd/mm/aaaa', () => {
    const lines = toStatementLines([
      rpc({ row_type: 'opening', sort_key: 0, balance: 100, movement_date: '2026-01-01', description: 'Saldo anterior' }),
      rpc({ row_type: 'invoice', sort_key: 1, balance: 221, debit: 121, number: 'F2026-0001', description: 'Factura F2026-0001', document_id: 'd1' }),
      rpc({ row_type: 'payment', sort_key: 2, balance: 71, credit: 150, number: 'RC2026-0001', description: 'Cobro', payment_id: 'p1' }),
    ])
    const csv = ledgerCsv(lines)
    const body = csv.slice(1).split('\r\n')
    expect(body[0]).toBe('Fecha;Documento;Concepto;Cargo;Abono;Saldo')
    expect(body[1]).toBe(';;Saldo anterior;;;100,00')
    expect(body[2]).toBe('09/03/2026;F2026-0001;Factura F2026-0001;121,00;;221,00')
    expect(body[3]).toBe('09/03/2026;RC2026-0001;Cobro;;150,00;71,00')
  })
})

describe('CSV de antigüedad', () => {
  const rows: AgingRow[] = [
    { documentId: 'a', customerId: 'c1', customerName: 'Acme; SL', fullNumber: 'F1', issueDate: null, dueDate: null, daysOverdue: 0, balance: 100, bucket: 'current', isLegacy: false },
    { documentId: 'b', customerId: 'c1', customerName: 'Acme; SL', fullNumber: 'F2', issueDate: null, dueDate: null, daysOverdue: 120, balance: 20.5, bucket: '90+', isLegacy: false },
  ]

  it('una fila por cliente y fila de totales, con el nombre entre comillas', () => {
    const csv = agingCsv(agingByCustomer(rows, false), agingTotals(rows, false))
    const lines = csv.slice(1).split('\r\n').filter(Boolean)
    expect(lines[0]).toBe('Cliente;Al corriente;1–30 días;31–60 días;61–90 días;Más de 90 días;Total;Nº facturas')
    expect(lines[1]).toBe('"Acme; SL";100,00;0,00;0,00;0,00;20,50;120,50;2')
    expect(lines[2]).toBe('Total;100,00;0,00;0,00;0,00;20,50;120,50;2')
  })
})

describe('periodo desde la URL', () => {
  const TODAY = '2026-11-30'
  it('sin parámetros: este año', () => {
    const r = periodFromParams({}, TODAY)
    expect(r.ok && r.period).toMatchObject({ preset: 'year', from: '2026-01-01', to: TODAY })
  })
  it('personalizado con fechas', () => {
    const r = periodFromParams({ periodo: 'custom', desde: '2026-05-01', hasta: '2026-05-31' }, TODAY)
    expect(r.ok && r.period).toMatchObject({ preset: 'custom', from: '2026-05-01', to: '2026-05-31' })
  })
})
