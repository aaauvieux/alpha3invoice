import { describe, expect, it } from 'vitest'
import {
  balanceText,
  buildStatementModel,
  lineHref,
  statementStamp,
  summarizeLines,
  toStatementLines,
  type StatementLine,
  type StatementRpcRow,
} from './statement'

const row = (partial: Partial<StatementRpcRow> & Pick<StatementRpcRow, 'row_type' | 'sort_key' | 'balance'>): StatementRpcRow => ({
  movement_date: '2026-03-01',
  document_id: '',
  payment_id: '',
  number: '',
  description: '',
  debit: 0,
  credit: 0,
  ...partial,
})

// Saldo anterior 100 €, factura de 121 €, abono de 21 € (rectificativa) y cobro de 150 €.
const rows: StatementRpcRow[] = [
  row({ row_type: 'opening', sort_key: 0, balance: 100, description: 'Saldo anterior', movement_date: '2026-01-01' }),
  row({ row_type: 'invoice', sort_key: 1, balance: 221, debit: 121, document_id: 'd1', number: 'F2026-0001', description: 'Factura F2026-0001' }),
  row({ row_type: 'credit_note', sort_key: 2, balance: 200, credit: 21, document_id: 'd2', number: 'R2026-0001', description: 'Rectificativa' }),
  row({ row_type: 'payment', sort_key: 3, balance: 50, credit: 150, payment_id: 'p1', number: 'RC2026-0001', description: 'Cobro' }),
]

describe('estado de cuenta: líneas y resumen', () => {
  it('convierte filas en líneas con importes redondeados y enlaces', () => {
    const lines = toStatementLines(rows)
    expect(lines).toHaveLength(4)
    expect(lines[1]).toMatchObject({ kind: 'invoice', debit: 121, documentId: 'd1', number: 'F2026-0001' })
    expect(lines[3]).toMatchObject({ kind: 'payment', paymentId: 'p1', credit: 150 })
  })

  it('saldo anterior, cargos, abonos y saldo final', () => {
    const summary = summarizeLines(toStatementLines(rows))
    expect(summary).toEqual({ opening: 100, charges: 121, credits: 171, closing: 50 })
  })

  it('el saldo final cuadra con anterior + cargos − abonos', () => {
    const summary = summarizeLines(toStatementLines(rows))
    expect(Math.round((summary.opening + summary.charges - summary.credits) * 100) / 100).toBe(summary.closing)
  })

  it('sin línea de saldo anterior (periodo sin fecha de inicio) el anterior es 0', () => {
    const lines = toStatementLines(rows.slice(1))
    const summary = summarizeLines(lines)
    expect(summary.opening).toBe(0)
    expect(summary.charges).toBe(121)
    expect(summary.closing).toBe(50)
  })

  it('sin movimientos el saldo final es el anterior', () => {
    expect(summarizeLines(toStatementLines([rows[0]]))).toEqual({ opening: 100, charges: 0, credits: 0, closing: 100 })
    expect(summarizeLines([])).toEqual({ opening: 0, charges: 0, credits: 0, closing: 0 })
  })

  it('enlaces: factura y rectificativa a su documento, cobro a su recibo, saldo anterior sin enlace', () => {
    const lines = toStatementLines(rows)
    expect(lineHref(lines[0])).toBeNull()
    expect(lineHref(lines[1])).toMatch(/d1$/)
    expect(lineHref(lines[2])).toMatch(/d2$/)
    expect(lineHref(lines[3])).toBe('/cobros/p1')
  })

  it('saldo negativo se muestra como "a favor"', () => {
    expect(balanceText(-30)).toMatch(/30,00\s*€ a favor$/)
    expect(balanceText(0)).toMatch(/^0,00\s*€$/)
  })
})

describe('estado de cuenta: modelo del PDF', () => {
  const lines: StatementLine[] = toStatementLines(rows)

  it('resumen, líneas y vencido', () => {
    const model = buildStatementModel({
      issuer: { name: 'Acme SL', nif: 'B12345678' },
      customer: { name: 'Cliente Demo SA', nif: 'A87654321' },
      periodLabel: '2026',
      from: '2026-01-01',
      to: '2026-11-30',
      generatedOn: '30/11/2026',
      lines,
      overdue: [{ number: 'F2026-0001', dueDate: '2026-02-01', daysOverdue: 302, pending: 121 }],
    })
    expect(model.title).toBe('ESTADO DE CUENTA')
    expect(model.period).toContain('01/01/2026')
    expect(model.period).toContain('30/11/2026')
    expect(model.summary.map((s) => s.label)).toEqual([
      'Saldo anterior',
      'Cargos del periodo',
      'Abonos del periodo',
      'Saldo final',
      'Vencido',
    ])
    expect(model.summary[4]).toMatchObject({ danger: true })
    expect(model.ledger[0]).toMatchObject({ opening: true, debit: '', credit: '' })
    expect(model.ledger[1].debit).toMatch(/121,00/)
    expect(model.overdue[0]).toMatchObject({ number: 'F2026-0001', dueDate: '01/02/2026', daysOverdue: '302' })
    expect(model.empty).toBe(false)
  })

  it('cliente sin nombre usa la etiqueta de consumidor final y periodo "Todo"', () => {
    const model = buildStatementModel({
      issuer: { name: 'Acme SL', nif: null },
      customer: { name: '  ', nif: null },
      periodLabel: 'Todo',
      from: null,
      to: null,
      generatedOn: '30/11/2026',
      lines: [],
      overdue: [],
    })
    expect(model.customer.name).toBe('Cliente final')
    expect(model.period).toBe('Todo (Todo el historial)')
    expect(model.empty).toBe(true)
    expect(model.summary[4].danger).toBe(false)
  })
})

describe('sello de fichero', () => {
  it('yyyymmdd-hhmmss en hora de Madrid', () => {
    // 2026-01-15 12:00:00 UTC = 13:00 en Madrid (CET, UTC+1)
    expect(statementStamp(new Date('2026-01-15T12:00:00Z'))).toBe('20260115-130000')
    // 2026-07-01 12:00:00 UTC = 14:00 en Madrid (CEST, UTC+2)
    expect(statementStamp(new Date('2026-07-01T12:00:00Z'))).toBe('20260701-140000')
  })
})
