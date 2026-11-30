// Agregados de gastos confirmados para los informes. Funciones puras, en céntimos.
import { fromCents, toCents } from './money'

type ExpenseRate = { vatRate: number; base: number; vat: number }

// Gasto confirmado del periodo. rates viene de las líneas de IVA (input_vat_facts).
export type ExpenseFact = {
  id: string
  issueDate: string | null
  supplierId: string | null
  supplierName: string | null
  supplierNif: string | null
  invoiceNumber: string | null
  categoryName: string | null
  total: number
  vat: number
  deductible: boolean
  rates: ExpenseRate[]
}

export type NamedTotal = { name: string; total: number; count: number }

const NO_CATEGORY = 'Sin categoría'
const NO_SUPPLIER = 'Sin proveedor'

function groupTotals(facts: readonly ExpenseFact[], keyOf: (fact: ExpenseFact) => string): NamedTotal[] {
  const groups = new Map<string, { cents: number; count: number }>()
  for (const fact of facts) {
    const key = keyOf(fact)
    const current = groups.get(key) ?? { cents: 0, count: 0 }
    groups.set(key, { cents: current.cents + toCents(fact.total), count: current.count + 1 })
  }
  return [...groups.entries()]
    .map(([name, value]) => ({ name, total: fromCents(value.cents), count: value.count }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'es'))
}

export function expensesByCategory(facts: readonly ExpenseFact[]): NamedTotal[] {
  return groupTotals(facts, (fact) => fact.categoryName ?? NO_CATEGORY)
}

// Proveedores ordenados por importe; el resto se agrupa en "Otros" si hay más del límite.
export function topSuppliers(facts: readonly ExpenseFact[], limit: number): NamedTotal[] {
  const all = groupTotals(facts, (fact) => fact.supplierName ?? NO_SUPPLIER)
  if (all.length <= limit) return all
  const head = all.slice(0, limit)
  const rest = all.slice(limit)
  const others = rest.reduce(
    (acc, row) => ({ cents: acc.cents + toCents(row.total), count: acc.count + row.count }),
    { cents: 0, count: 0 }
  )
  return [...head, { name: 'Otros', total: fromCents(others.cents), count: others.count }]
}

// Evolución mensual en los meses del periodo (incluye meses sin gastos con 0).
export function monthlyExpenses(facts: readonly ExpenseFact[], months: readonly string[]): { month: string; total: number }[] {
  const cents = new Map(months.map((month) => [month, 0]))
  for (const fact of facts) {
    const month = fact.issueDate?.slice(0, 7)
    if (month && cents.has(month)) cents.set(month, (cents.get(month) ?? 0) + toCents(fact.total))
  }
  return months.map((month) => ({ month, total: fromCents(cents.get(month) ?? 0) }))
}

type BookRow = {
  id: string
  issueDate: string | null
  invoiceNumber: string | null
  supplierNif: string | null
  supplierName: string | null
  // Base por tipo impositivo (cada columna del libro).
  baseByRate: Record<string, number>
  vat: number
  total: number
  deductible: boolean
}

export type Book = { rates: number[]; rows: BookRow[]; totals: { baseByRate: Record<string, number>; vat: number; total: number } }

// Libro de facturas recibidas: una fila por gasto, columnas de base por tipo presentes en el periodo.
export function buildBook(facts: readonly ExpenseFact[]): Book {
  const rateSet = new Set<number>()
  for (const fact of facts) for (const rate of fact.rates) rateSet.add(rate.vatRate)
  const rates = [...rateSet].sort((a, b) => a - b)

  const rows: BookRow[] = [...facts]
    .sort((a, b) => (a.issueDate ?? '').localeCompare(b.issueDate ?? '') || (a.invoiceNumber ?? '').localeCompare(b.invoiceNumber ?? ''))
    .map((fact) => {
      const baseByRate: Record<string, number> = {}
      for (const rate of rates) {
        const base = fact.rates.filter((r) => r.vatRate === rate).reduce((sum, r) => sum + toCents(r.base), 0)
        baseByRate[String(rate)] = fromCents(base)
      }
      return {
        id: fact.id,
        issueDate: fact.issueDate,
        invoiceNumber: fact.invoiceNumber,
        supplierNif: fact.supplierNif,
        supplierName: fact.supplierName,
        baseByRate,
        vat: fact.vat,
        total: fact.total,
        deductible: fact.deductible,
      }
    })

  const totals = {
    baseByRate: Object.fromEntries(rates.map((rate) => [String(rate), fromCents(rows.reduce((sum, row) => sum + toCents(row.baseByRate[String(rate)] ?? 0), 0))])),
    vat: fromCents(rows.reduce((sum, row) => sum + toCents(row.vat), 0)),
    total: fromCents(rows.reduce((sum, row) => sum + toCents(row.total), 0)),
  }
  return { rates, rows, totals }
}
