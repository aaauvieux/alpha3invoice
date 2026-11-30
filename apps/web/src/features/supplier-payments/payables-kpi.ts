import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/supabase/fetch-all'
import { fromCents, toCents } from '../reports/money'

export type PayablesKpi = {
  // Pendiente de pagar en gastos confirmados.
  pending: number
  // Facturas con saldo cuyo vencimiento ya pasó (fecha de Madrid).
  overdueCount: number
  overdueAmount: number
  count: number
}

// Saldos de gastos confirmados según expense_balances. Solo confirmados: los borradores no se pagan.
export async function getPayablesKpi(tenantId: string, todayYmd: string): Promise<PayablesKpi> {
  const supabase = await createClient()
  const confirmed = await fetchAll<{ id: string }>((from, to) =>
    supabase.from('expenses').select('id').eq('tenant_id', tenantId).eq('status', 'confirmed').order('id').range(from, to)
  )
  const confirmedIds = new Set(confirmed.map((row) => row.id))
  const balances = await fetchAll<{ expense_id: string | null; balance: number | null; due_date: string | null }>((from, to) =>
    supabase.from('expense_balances').select('expense_id, balance, due_date').eq('tenant_id', tenantId).order('expense_id').range(from, to)
  )

  let pending = 0
  let overdueCount = 0
  let overdueAmount = 0
  let count = 0
  for (const row of balances) {
    if (!row.expense_id || !confirmedIds.has(row.expense_id)) continue
    const balance = toCents(Number(row.balance ?? 0))
    if (balance <= 0) continue
    pending += balance
    count += 1
    if (row.due_date && row.due_date < todayYmd) {
      overdueCount += 1
      overdueAmount += balance
    }
  }
  return { pending: fromCents(pending), overdueCount, overdueAmount: fromCents(overdueAmount), count }
}
