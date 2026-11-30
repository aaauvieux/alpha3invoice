import { describe, expect, it } from 'vitest'
import { buildVatReportModel, VAT_DISCLAIMER } from './vat-report'
import { libroCsv, methodsCsv, periodsCsv } from './exports'
import type { BookRow, VatSummary } from './aggregate'

describe('CSV de informes', () => {
  it('facturación por periodo con decimal coma y punto y coma', () => {
    const csv = periodsCsv([
      { key: '2026-01', label: 'ene 2026', invoices: 2, rectifications: 1, base: 100, vat: 21, surcharge: 0, irpf: 0, total: 121 },
    ])
    const lines = csv.slice(1).split('\r\n')
    expect(lines[0]).toBe('Periodo;Nº facturas;Nº rectificativas;Base imponible;IVA;Recargo;IRPF;Total')
    expect(lines[1]).toBe('ene 2026;2;1;100,00;21,00;0,00;0,00;121,00')
  })

  it('cobros por medio de pago con nombre en español', () => {
    const csv = methodsCsv([{ method: 'transfer', count: 3, amount: 1200.5, share: 0.6667 }])
    expect(csv.slice(1).split('\r\n')[1]).toBe('Transferencia;3;1200,50;66,7')
  })

  it('libro registro: fechas dd/mm/aaaa y columnas del libro', () => {
    const row: BookRow = {
      documentId: 'x',
      issueDate: '2026-03-10',
      operationDate: '2026-03-01',
      fullNumber: 'F2026-0002',
      type: 'F1',
      customerNif: 'B12345678',
      customerName: 'Acme; SL',
      base: 100,
      vatRate: 21,
      vat: 21,
      surchargeRate: 0,
      surcharge: 0,
      irpf: 15,
      total: 106,
      estimated: false,
    }
    const lines = libroCsv([row]).slice(1).split('\r\n')
    expect(lines[0]).toBe(
      'Fecha expedición;Fecha operación;Número;Tipo;NIF destinatario;Nombre destinatario;Base imponible;Tipo IVA;Cuota IVA;Tipo recargo;Cuota recargo;Retención IRPF;Total'
    )
    expect(lines[1]).toBe('10/03/2026;01/03/2026;F2026-0002;F1;B12345678;"Acme; SL";100,00;21,00;21,00;0,00;0,00;15,00;106,00')
  })
})

describe('resumen trimestral de IVA (modelo)', () => {
  const summary: VatSummary = {
    rows: [
      { vatRate: 21, surchargeRate: 0, estimated: false, base: 100, vat: 21, surcharge: 0 },
      { vatRate: 10, surchargeRate: 0, estimated: true, base: 50, vat: 5, surcharge: 0 },
    ],
    totals: { base: 150, vat: 26, surcharge: 0 },
  }

  it('filas por tipo, totales, IRPF y disclaimer', () => {
    const model = buildVatReportModel({
      company: { name: 'Acme SL', nif: 'B12345678' },
      quarter: 'T1 2026',
      generatedOn: '30/11/2026',
      summary,
      irpf: [{ key: 'c1', name: 'Beta', nif: 'A87654321', count: 2, irpf: 22.5 }],
    })
    expect(model.title).toBe('RESUMEN TRIMESTRAL DE IVA')
    expect(model.rows[0]).toMatchObject({ rate: '21 %', surcharge: '0 %', estimated: false })
    expect(model.rows[1].estimated).toBe(true)
    expect(model.totals.vat).toMatch(/26,00/)
    expect(model.irpfTotal).toMatch(/22,50/)
    expect(model.irpf[0]).toMatchObject({ name: 'Beta', count: 2 })
    expect(model.disclaimer).toBe(VAT_DISCLAIMER)
    expect(model.disclaimer).toContain('303')
  })

  it('sin cliente NIF vacío y sin retenciones 0,00 €', () => {
    const model = buildVatReportModel({
      company: { name: 'Acme', nif: null },
      quarter: 'T2 2026',
      generatedOn: '01/07/2026',
      summary: { rows: [], totals: { base: 0, vat: 0, surcharge: 0 } },
      irpf: [],
    })
    expect(model.company.nif).toBe('')
    expect(model.irpfTotal).toMatch(/^0,00\s€$/)
  })
})
