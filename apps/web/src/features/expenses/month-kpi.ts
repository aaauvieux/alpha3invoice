import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/supabase/fetch-all'
import { shiftMonth } from '@/features/dashboard/math'
import { countPendingExpenses } from './queries'
import { cents, fromCents } from './totals'

export type ExpenseMonthKpi = {
  // Solo gastos confirmados, por mes de fecha de emisión (zona Madrid: fechas solo día).
  thisMonth: { total: number; count: number }
  previousMonth: { total: number; count: number }
  pending: number
}

export async function getExpenseMonthKpi(tenantId: string, todayYmd: string): Promise<ExpenseMonthKpi> {
  const supabase = await createClient()
  const thisKey = todayYmd.slice(0, 7)
  const previousKey = shiftMonth(todayYmd, -1)

  const [rows, pending] = await Promise.all([
    fetchAll<{ issue_date: string | null; total: number }>((from, to) =>
      supabase
        .from('expenses')
        .select('issue_date, total')
        .eq('tenant_id', tenantId)
        .eq('status', 'confirmed')
        .gte('issue_date', `${previousKey}-01`)
        .order('id')
        .range(from, to)
    ),
    countPendingExpenses(tenantId),
  ])

  const sums = {
    thisMonth: { cents: 0, count: 0 },
    previousMonth: { cents: 0, count: 0 },
  }
  for (const row of rows) {
    const key = row.issue_date?.slice(0, 7)
    if (key === thisKey) {
      sums.thisMonth.cents += cents(Number(row.total))
      sums.thisMonth.count += 1
    } else if (key === previousKey) {
      sums.previousMonth.cents += cents(Number(row.total))
      sums.previousMonth.count += 1
    }
  }

  return {
    thisMonth: { total: fromCents(sums.thisMonth.cents), count: sums.thisMonth.count },
    previousMonth: { total: fromCents(sums.previousMonth.cents), count: sums.previousMonth.count },
    pending,
  }
}
