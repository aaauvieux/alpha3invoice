import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { getBalances, getConversions, getPendingCollection, paymentStatusesOf } from '@/features/documents/queries'
import { getOverdueCollection } from '@/features/payments/queries'
import { agingTotals, type AgingTotals } from '@/features/statements/aging'
import { getReceivables } from '@/features/statements/queries'
import { shiftMonth } from './math'

// Datos del dashboard. Todas las fechas son solo día (YYYY-MM-DD) y se agregan como texto:
// así no hay desfase de zona horaria. "Mes actual" y "año" se calculan en Europe/Madrid (todayYmd).

export type MonthPoint = { month: string; total: number }
export type RecentInvoice = {
  id: string
  number: string
  // null = factura sin cliente identificado (consumidor final).
  customer: string | null
  simplified: boolean
  total: number
  status: string
  issueDate: string | null
  balance: number | null
  // Estado de cobro (sólo facturas emitidas).
  paymentStatus: string | null
}
export type TopCustomer = { name: string; total: number; count: number }

export type DashboardData = {
  thisMonth: { total: number; count: number }
  previousMonth: { total: number; count: number }
  pending: number
  // Saldo de facturas con vencimiento pasado sin cobrar.
  overdue: number
  series: MonthPoint[]
  recent: RecentInvoice[]
  topCustomers: TopCustomer[]
  yearTotal: number
  // Presupuestos abiertos: emitidos, sin respuesta, sin convertir y no caducados.
  openQuotes: { count: number; total: number }
  // Antigüedad de saldos sin facturas históricas.
  aging: AgingTotals
}

const ISSUED = ['issued', 'accepted']


export async function getDashboardData(tenantId: string, todayYmd: string): Promise<DashboardData> {
  const supabase = await createClient()
  const thisMonthKey = todayYmd.slice(0, 7)
  const previousMonthKey = shiftMonth(todayYmd, -1)
  const yearKey = todayYmd.slice(0, 4)
  const seriesFrom = `${shiftMonth(todayYmd, -11)}-01`
  const yearFrom = `${yearKey}-01-01`

  const [issued, recent, pending, overdue, receivables] = await Promise.all([
    supabase
      .from('documents')
      .select('issue_date, total, customer_name')
      .eq('tenant_id', tenantId)
      .in('doc_type', ['invoice', 'credit_note'])
      .in('status', ISSUED)
      .gte('issue_date', seriesFrom),
    supabase
      .from('documents')
      .select('id, full_number, customer_name, total, status, issue_date, invoice_type')
      .eq('tenant_id', tenantId)
      .eq('doc_type', 'invoice')
      .order('issue_date', { ascending: false, nullsFirst: true })
      .order('created_at', { ascending: false })
      .limit(5),
    getPendingCollection(tenantId),
    getOverdueCollection(tenantId),
    getReceivables(tenantId),
  ])
  if (issued.error) throw new Error(`No se pudo calcular el resumen: ${issued.error.message}`)
  if (recent.error) throw new Error(`No se pudieron cargar las facturas recientes: ${recent.error.message}`)

  const byMonth = new Map<string, { total: number; count: number }>()
  for (let i = 11; i >= 0; i--) byMonth.set(shiftMonth(todayYmd, -i), { total: 0, count: 0 })

  let yearTotal = 0
  const customers = new Map<string, { total: number; count: number }>()

  for (const row of issued.data ?? []) {
    const date = row.issue_date
    if (!date) continue
    const key = date.slice(0, 7)
    const bucket = byMonth.get(key)
    const amount = Number(row.total)
    if (bucket) {
      bucket.total += amount
      bucket.count += 1
    }
    if (date >= yearFrom) {
      yearTotal += amount
      // Sin cliente identificado no hay "top cliente": la factura cuenta en el total del año, no en el ranking.
      const name = row.customer_name?.trim()
      if (name) {
        const current = customers.get(name) ?? { total: 0, count: 0 }
        customers.set(name, { total: current.total + amount, count: current.count + 1 })
      }
    }
  }

  const topCustomers = [...customers.entries()]
    .map(([name, value]) => ({ name, ...value }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)

  const quotes = await supabase
    .from('documents')
    .select('id, total, due_date')
    .eq('tenant_id', tenantId)
    .eq('doc_type', 'quote')
    .eq('status', 'issued')
  if (quotes.error) throw new Error(`No se pudieron cargar los presupuestos: ${quotes.error.message}`)
  const quoteRows = quotes.data ?? []
  const quoteConversions = await getConversions(quoteRows.map((row) => row.id))
  const openQuotes = quoteRows.reduce(
    (acc, row) => {
      const converted = (quoteConversions[row.id]?.convertedCount ?? 0) > 0
      const expired = row.due_date !== null && row.due_date < todayYmd
      if (converted || expired) return acc
      return { count: acc.count + 1, total: acc.total + Number(row.total) }
    },
    { count: 0, total: 0 }
  )

  const recentRows = recent.data ?? []
  const recentIds = recentRows.map((row) => row.id)
  const [balances, paymentStatuses] = await Promise.all([getBalances(recentIds), paymentStatusesOf(recentIds)])

  return {
    thisMonth: byMonth.get(thisMonthKey) ?? { total: 0, count: 0 },
    previousMonth: byMonth.get(previousMonthKey) ?? { total: 0, count: 0 },
    pending,
    overdue,
    series: [...byMonth.entries()].map(([month, value]) => ({ month, total: value.total })),
    recent: recentRows.map((row) => ({
      id: row.id,
      number: row.full_number ?? 'Borrador',
      customer: row.customer_name?.trim() || null,
      simplified: row.invoice_type === 'F2',
      total: Number(row.total),
      status: row.status,
      issueDate: row.issue_date,
      balance: row.status === 'issued' ? (balances[row.id] ?? null) : null,
      paymentStatus: row.status === 'issued' ? (paymentStatuses[row.id] ?? null) : null,
    })),
    topCustomers,
    yearTotal,
    openQuotes,
    aging: agingTotals(receivables, false),
  }
}
