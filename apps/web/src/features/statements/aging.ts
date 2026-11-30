// Antigüedad de saldos: agregación por cliente y tramo. Funciones puras.
import { round2 } from './statement'

export const BUCKETS = ['current', '1-30', '31-60', '61-90', '90+'] as const
export type Bucket = (typeof BUCKETS)[number]

export const BUCKET_LABELS: Record<Bucket, string> = {
  current: 'Al corriente',
  '1-30': '1–30',
  '31-60': '31–60',
  '61-90': '61–90',
  '90+': '+90',
}

export type AgingRow = {
  documentId: string
  customerId: string
  customerName: string | null
  fullNumber: string | null
  issueDate: string | null
  dueDate: string | null
  daysOverdue: number
  balance: number
  bucket: string
  isLegacy: boolean
}

export type CustomerAging = {
  customerId: string
  customerName: string | null
  buckets: Record<Bucket, number>
  total: number
  over90: number
  count: number
}

export type AgingTotals = Record<Bucket, number> & { total: number; count: number }

export function isBucket(value: string): value is Bucket {
  return (BUCKETS as readonly string[]).includes(value)
}

export function emptyBuckets(): Record<Bucket, number> {
  return { current: 0, '1-30': 0, '31-60': 0, '61-90': 0, '90+': 0 }
}

// Histórico = facturas migradas de la app anterior. Por defecto no se incluyen.
function included(rows: AgingRow[], includeLegacy: boolean): AgingRow[] {
  return rows.filter((row) => row.balance > 0 && isBucket(row.bucket) && (includeLegacy || !row.isLegacy))
}

export function agingByCustomer(rows: AgingRow[], includeLegacy: boolean): CustomerAging[] {
  const map = new Map<string, CustomerAging>()
  for (const row of included(rows, includeLegacy)) {
    const bucket = row.bucket as Bucket
    const entry = map.get(row.customerId) ?? {
      customerId: row.customerId,
      customerName: row.customerName,
      buckets: emptyBuckets(),
      total: 0,
      over90: 0,
      count: 0,
    }
    entry.buckets[bucket] = round2(entry.buckets[bucket] + row.balance)
    entry.total = round2(entry.total + row.balance)
    entry.count += 1
    if (bucket === '90+') entry.over90 = round2(entry.over90 + row.balance)
    map.set(row.customerId, entry)
  }
  return [...map.values()]
}

export function agingTotals(rows: AgingRow[], includeLegacy: boolean): AgingTotals {
  const totals: AgingTotals = { ...emptyBuckets(), total: 0, count: 0 }
  for (const row of included(rows, includeLegacy)) {
    const bucket = row.bucket as Bucket
    totals[bucket] = round2(totals[bucket] + row.balance)
    totals.total = round2(totals.total + row.balance)
    totals.count += 1
  }
  return totals
}

// Vencido = todo lo que no está al corriente.
export function overdueOf(totals: AgingTotals): number {
  return round2(totals['1-30'] + totals['31-60'] + totals['61-90'] + totals['90+'])
}

export type AgingSort = 'total' | 'over90'

export function sortAging(list: CustomerAging[], by: AgingSort): CustomerAging[] {
  const key = (item: CustomerAging) => (by === 'over90' ? item.over90 : item.total)
  return [...list].sort((a, b) => key(b) - key(a) || (a.customerName ?? '').localeCompare(b.customerName ?? '', 'es'))
}
