// Agregaciones de los informes. Funciones puras sobre hechos ya leídos de las vistas.
// Convención: las rectificativas llegan con importes negativos desde la vista, así que las sumas netean solas.
import { customerLabel } from '../documents/simplified'
import { fromCents, ratio, roundTo, sumMoney, toCents } from './money'

export type SaleFact = {
  documentId: string
  docType: string
  invoiceType: string | null
  fullNumber: string | null
  issueDate: string
  operationDate: string | null
  customerId: string | null
  customerName: string | null
  customerNif: string | null
  taxBase: number
  vatTotal: number
  surchargeTotal: number
  irpfAmount: number
  total: number
  isLegacy: boolean
}

export type VatFact = {
  documentId: string
  docType: string
  invoiceType: string | null
  fullNumber: string | null
  issueDate: string
  customerName: string | null
  customerNif: string | null
  base: number
  vatRate: number
  vatAmount: number
  surchargeRate: number
  surchargeAmount: number
  rateEstimated: boolean
  isLegacy: boolean
}

export type ProductFact = {
  lineId: string
  documentId: string
  docType: string
  issueDate: string
  productId: string | null
  productName: string | null
  quantity: number
  lineBase: number
  isLegacy: boolean
}

export type CollectionFact = {
  allocationId: string
  paymentId: string
  paymentDate: string
  method: string
  customerId: string | null
  amount: number
  daysToPay: number
  daysLate: number
  isLegacy: boolean
}

// Cobros registrados (incluye el saldo a favor sin aplicar).
export type PaymentFact = {
  paymentId: string
  paymentDate: string
  method: string
  amount: number
  customerId: string | null
}

export type Totals = {
  invoices: number
  rectifications: number
  base: number
  vat: number
  surcharge: number
  irpf: number
  total: number
}

const isCredit = (docType: string) => docType === 'credit_note'

export function sumSales(facts: SaleFact[]): Totals {
  return {
    invoices: facts.filter((f) => !isCredit(f.docType)).length,
    rectifications: facts.filter((f) => isCredit(f.docType)).length,
    base: sumMoney(facts.map((f) => f.taxBase)),
    vat: sumMoney(facts.map((f) => f.vatTotal)),
    surcharge: sumMoney(facts.map((f) => f.surchargeTotal)),
    irpf: sumMoney(facts.map((f) => f.irpfAmount)),
    total: sumMoney(facts.map((f) => f.total)),
  }
}

export function emptyTotals(): Totals {
  return { invoices: 0, rectifications: 0, base: 0, vat: 0, surcharge: 0, irpf: 0, total: 0 }
}

// Ticket medio: total de facturas (sin rectificativas) / nº de facturas.
export function averageTicket(facts: SaleFact[]): number {
  const invoices = facts.filter((f) => !isCredit(f.docType))
  if (invoices.length === 0) return 0
  return fromCents(Math.round(invoices.reduce((sum, f) => sum + toCents(f.total), 0) / invoices.length))
}

export type PeriodRow = Totals & { key: string; label: string }

// Agrupa por mes (YYYY-MM) o trimestre (YYYY-Tn), en orden cronológico.
export function groupSales(facts: SaleFact[], granularity: 'month' | 'quarter'): PeriodRow[] {
  const groups = new Map<string, SaleFact[]>()
  for (const fact of facts) {
    const key = granularity === 'month' ? fact.issueDate.slice(0, 7) : quarterKey(fact.issueDate)
    groups.set(key, [...(groups.get(key) ?? []), fact])
  }
  return [...groups.keys()]
    .sort()
    .map((key) => ({ key, label: granularity === 'month' ? monthLabel(key) : key.replace('-', ' '), ...sumSales(groups.get(key) ?? []) }))
}

// Serie mensual completa (rellena con ceros) para el gráfico y la comparación.
export function monthSeries(facts: SaleFact[], months: string[]): { month: string; total: number }[] {
  const totals = new Map<string, number[]>()
  for (const fact of facts) {
    const key = fact.issueDate.slice(0, 7)
    totals.set(key, [...(totals.get(key) ?? []), fact.total])
  }
  return months.map((month) => ({ month, total: sumMoney(totals.get(month) ?? []) }))
}

export function quarterKey(ymd: string): string {
  const year = ymd.slice(0, 4)
  const quarter = Math.floor((Number(ymd.slice(5, 7)) - 1) / 3) + 1
  return `${year}-T${quarter}`
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

export function monthLabel(key: string): string {
  const [year, month] = key.split('-')
  return `${MONTHS[Number(month) - 1]} ${year}`
}

export type TypeSplit = { completas: Totals; simplificadas: Totals; rectificativas: Totals }

// Completas (F1), simplificadas (F2) y rectificativas. Sin tipo conocido cuenta como completa.
export function splitByType(facts: SaleFact[]): TypeSplit {
  return {
    completas: sumSales(facts.filter((f) => !isCredit(f.docType) && f.invoiceType !== 'F2')),
    simplificadas: sumSales(facts.filter((f) => !isCredit(f.docType) && f.invoiceType === 'F2')),
    rectificativas: sumSales(facts.filter((f) => isCredit(f.docType))),
  }
}

export type CustomerRow = { key: string; name: string; nif: string | null; count: number; total: number; share: number }

// Ranking por facturación neta. Sin cliente identificado se agrupan como "Cliente final".
export function byCustomer(facts: SaleFact[]): CustomerRow[] {
  const groups = new Map<string, { name: string; nif: string | null; count: number; totals: number[] }>()
  for (const fact of facts) {
    const key = fact.customerId ?? ''
    const entry = groups.get(key) ?? { name: customerLabel(fact.customerName), nif: fact.customerNif, count: 0, totals: [] }
    entry.count += 1
    entry.totals.push(fact.total)
    groups.set(key, entry)
  }
  const grand = sumMoney([...groups.values()].flatMap((g) => g.totals))
  return [...groups.entries()]
    .map(([key, g]) => {
      const total = sumMoney(g.totals)
      return { key, name: g.name, nif: g.nif, count: g.count, total, share: ratio(total, grand) }
    })
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'es'))
}

export type ProductRow = { key: string; name: string; quantity: number; base: number }

export function byProduct(facts: ProductFact[]): ProductRow[] {
  const groups = new Map<string, { name: string; quantity: number; bases: number[] }>()
  for (const fact of facts) {
    const key = fact.productId ?? `name:${fact.productName ?? ''}`
    const entry = groups.get(key) ?? { name: fact.productName?.trim() || 'Sin nombre', quantity: 0, bases: [] }
    entry.quantity += fact.quantity
    entry.bases.push(fact.lineBase)
    groups.set(key, entry)
  }
  return [...groups.entries()]
    .map(([key, g]) => ({ key, name: g.name, quantity: roundTo(g.quantity, 3), base: sumMoney(g.bases) }))
    .sort((a, b) => b.base - a.base || a.name.localeCompare(b.name, 'es'))
}

// ---------- IVA ----------

export type VatRateRow = {
  vatRate: number
  surchargeRate: number
  estimated: boolean
  base: number
  vat: number
  surcharge: number
}

export type VatSummary = {
  rows: VatRateRow[]
  totals: { base: number; vat: number; surcharge: number }
}

// Repercutido por tipo de IVA y de recargo. Las filas con tipo estimado van separadas.
export function vatSummary(facts: VatFact[]): VatSummary {
  const groups = new Map<string, VatRateRow & { bases: number[]; vats: number[]; surs: number[] }>()
  for (const fact of facts) {
    const key = `${fact.vatRate}|${fact.surchargeRate}|${fact.rateEstimated}`
    const entry =
      groups.get(key) ?? {
        vatRate: fact.vatRate,
        surchargeRate: fact.surchargeRate,
        estimated: fact.rateEstimated,
        base: 0,
        vat: 0,
        surcharge: 0,
        bases: [],
        vats: [],
        surs: [],
      }
    entry.bases.push(fact.base)
    entry.vats.push(fact.vatAmount)
    entry.surs.push(fact.surchargeAmount)
    groups.set(key, entry)
  }
  const rows = [...groups.values()]
    .map((g) => ({
      vatRate: g.vatRate,
      surchargeRate: g.surchargeRate,
      estimated: g.estimated,
      base: sumMoney(g.bases),
      vat: sumMoney(g.vats),
      surcharge: sumMoney(g.surs),
    }))
    .sort((a, b) => b.vatRate - a.vatRate || b.surchargeRate - a.surchargeRate || Number(a.estimated) - Number(b.estimated))
  return {
    rows,
    totals: {
      base: sumMoney(rows.map((r) => r.base)),
      vat: sumMoney(rows.map((r) => r.vat)),
      surcharge: sumMoney(rows.map((r) => r.surcharge)),
    },
  }
}

export type IrpfRow = { key: string; name: string; nif: string | null; count: number; irpf: number }

// Retenciones que te han practicado tus clientes (modelo 130), por cliente. Netea rectificativas.
export function irpfByCustomer(facts: SaleFact[]): IrpfRow[] {
  const groups = new Map<string, { name: string; nif: string | null; count: number; amounts: number[] }>()
  for (const fact of facts) {
    if (fact.irpfAmount === 0) continue
    const key = fact.customerId ?? ''
    const entry = groups.get(key) ?? { name: customerLabel(fact.customerName), nif: fact.customerNif, count: 0, amounts: [] }
    entry.count += 1
    entry.amounts.push(fact.irpfAmount)
    groups.set(key, entry)
  }
  return [...groups.entries()]
    .map(([key, g]) => ({ key, name: g.name, nif: g.nif, count: g.count, irpf: sumMoney(g.amounts) }))
    .sort((a, b) => b.irpf - a.irpf || a.name.localeCompare(b.name, 'es'))
}

export type BookRow = {
  documentId: string
  issueDate: string
  operationDate: string
  fullNumber: string
  type: string
  customerNif: string
  customerName: string
  base: number
  vatRate: number
  vat: number
  surchargeRate: number
  surcharge: number
  irpf: number
  total: number
  estimated: boolean
}

// Libro registro de facturas expedidas: una fila por documento y tipo de IVA.
// La retención IRPF va sólo en la primera fila del documento, para que los totales no se dupliquen.
export function vatBook(vat: VatFact[], sales: SaleFact[]): BookRow[] {
  const salesById = new Map(sales.map((s) => [s.documentId, s]))
  const rowsByDoc = new Map<string, VatFact[]>()
  for (const fact of vat) rowsByDoc.set(fact.documentId, [...(rowsByDoc.get(fact.documentId) ?? []), fact])

  const rows: BookRow[] = []
  for (const [documentId, docRows] of rowsByDoc) {
    const sale = salesById.get(documentId)
    const sorted = [...docRows].sort((a, b) => b.vatRate - a.vatRate || b.surchargeRate - a.surchargeRate)
    const docIrpf = sale?.irpfAmount ?? 0
    sorted.forEach((fact, index) => {
      const irpf = index === 0 ? docIrpf : 0
      const total = fromCents(toCents(fact.base) + toCents(fact.vatAmount) + toCents(fact.surchargeAmount) - toCents(irpf))
      rows.push({
        documentId,
        issueDate: fact.issueDate,
        operationDate: sale?.operationDate ?? fact.issueDate,
        fullNumber: fact.fullNumber ?? 'Sin número',
        type: fact.invoiceType ?? (isCredit(fact.docType) ? 'R' : 'F'),
        customerNif: fact.customerNif ?? '',
        customerName: customerLabel(fact.customerName),
        base: fact.base,
        vatRate: fact.vatRate,
        vat: fact.vatAmount,
        surchargeRate: fact.surchargeRate,
        surcharge: fact.surchargeAmount,
        irpf,
        total,
        estimated: fact.rateEstimated,
      })
    })
  }
  return rows.sort((a, b) => a.issueDate.localeCompare(b.issueDate) || a.fullNumber.localeCompare(b.fullNumber, 'es'))
}

// ---------- Cobros ----------

export type CollectionStats = {
  collected: number
  count: number
  // Días medios de cobro ponderados por importe.
  weightedDaysToPay: number
  // Porcentaje del importe cobrado dentro de plazo (días de retraso <= 0).
  onTimeShare: number
  // Retraso medio ponderado por importe, sólo de los cobros tardíos.
  averageLateDays: number
}

export function collectionStats(facts: CollectionFact[]): CollectionStats {
  const collectedCents = facts.reduce((sum, f) => sum + toCents(f.amount), 0)
  const daysCents = facts.reduce((sum, f) => sum + f.daysToPay * toCents(f.amount), 0)
  const onTimeCents = facts.filter((f) => f.daysLate <= 0).reduce((sum, f) => sum + toCents(f.amount), 0)
  const late = facts.filter((f) => f.daysLate > 0)
  const lateCents = late.reduce((sum, f) => sum + toCents(f.amount), 0)
  const lateDaysCents = late.reduce((sum, f) => sum + f.daysLate * toCents(f.amount), 0)
  return {
    collected: fromCents(collectedCents),
    count: facts.length,
    weightedDaysToPay: collectedCents === 0 ? 0 : roundTo(daysCents / collectedCents, 1),
    onTimeShare: ratio(onTimeCents, collectedCents),
    averageLateDays: lateCents === 0 ? 0 : roundTo(lateDaysCents / lateCents, 1),
  }
}

export type MethodRow = { method: string; count: number; amount: number; share: number }

export function byMethod(payments: PaymentFact[]): MethodRow[] {
  const groups = new Map<string, number[]>()
  for (const p of payments) groups.set(p.method, [...(groups.get(p.method) ?? []), p.amount])
  const grand = sumMoney(payments.map((p) => p.amount))
  return [...groups.entries()]
    .map(([method, amounts]) => {
      const amount = sumMoney(amounts)
      return { method, count: amounts.length, amount, share: ratio(amount, grand) }
    })
    .sort((a, b) => b.amount - a.amount)
}

export type SlowRow = { key: string; name: string; count: number; collected: number; weightedDaysToPay: number }

// Clientes que más tardan en pagar (días ponderados por importe). Sólo con cobros imputados a facturas.
export function slowestCustomers(facts: CollectionFact[], names: Map<string, string>, limit = 10): SlowRow[] {
  const groups = new Map<string, CollectionFact[]>()
  for (const f of facts) {
    const key = f.customerId ?? ''
    groups.set(key, [...(groups.get(key) ?? []), f])
  }
  return [...groups.entries()]
    .map(([key, items]) => {
      const stats = collectionStats(items)
      return {
        key,
        name: key ? (names.get(key) ?? 'Cliente sin nombre') : 'Cliente final',
        count: stats.count,
        collected: stats.collected,
        weightedDaysToPay: stats.weightedDaysToPay,
      }
    })
    .sort((a, b) => b.weightedDaysToPay - a.weightedDaysToPay || b.collected - a.collected)
    .slice(0, limit)
}

// Cobrado por mes (para comparar con lo facturado).
export function collectedByMonth(payments: PaymentFact[], months: string[]): { month: string; total: number }[] {
  const groups = new Map<string, number[]>()
  for (const p of payments) {
    const key = p.paymentDate.slice(0, 7)
    groups.set(key, [...(groups.get(key) ?? []), p.amount])
  }
  return months.map((month) => ({ month, total: sumMoney(groups.get(month) ?? []) }))
}

// Tabla por mes cuando el periodo es corto; por trimestre cuando abarca más de tres meses.
export function tableGranularity(monthCount: number): 'month' | 'quarter' {
  return monthCount > 3 ? 'quarter' : 'month'
}
