// Modelo del "Resumen trimestral de IVA" (PDF y pantalla). Funciones puras.
import { formatCurrency } from '../../lib/format'
import type { IrpfRow, VatSummary } from './aggregate'

export const VAT_DISCLAIMER =
  'Información orientativa para preparar los modelos 303 y 130. Revísala con tu asesoría.'

export type VatReportModel = {
  title: string
  company: { name: string; nif: string }
  quarter: string
  generatedOn: string
  rows: { rate: string; surcharge: string; base: string; vat: string; surchargeAmount: string; estimated: boolean }[]
  totals: { base: string; vat: string; surcharge: string }
  irpf: { name: string; nif: string; count: number; amount: string }[]
  irpfTotal: string
  disclaimer: string
}

const percent = (value: number) => `${value.toLocaleString('es-ES', { maximumFractionDigits: 2 })} %`
const money = (value: number) => formatCurrency(value).replace(/ /g, ' ')

export function buildVatReportModel(input: {
  company: { name: string; nif: string | null }
  quarter: string
  generatedOn: string
  summary: VatSummary
  irpf: IrpfRow[]
}): VatReportModel {
  const irpfTotal = input.irpf.reduce((sum, row) => sum + row.irpf, 0)
  return {
    title: 'RESUMEN TRIMESTRAL DE IVA',
    company: { name: input.company.name, nif: input.company.nif ?? '' },
    quarter: input.quarter,
    generatedOn: input.generatedOn,
    rows: input.summary.rows.map((row) => ({
      rate: percent(row.vatRate),
      surcharge: percent(row.surchargeRate),
      base: money(row.base),
      vat: money(row.vat),
      surchargeAmount: money(row.surcharge),
      estimated: row.estimated,
    })),
    totals: {
      base: money(input.summary.totals.base),
      vat: money(input.summary.totals.vat),
      surcharge: money(input.summary.totals.surcharge),
    },
    irpf: input.irpf.map((row) => ({ name: row.name, nif: row.nif ?? '', count: row.count, amount: money(row.irpf) })),
    irpfTotal: money(irpfTotal),
    disclaimer: VAT_DISCLAIMER,
  }
}
