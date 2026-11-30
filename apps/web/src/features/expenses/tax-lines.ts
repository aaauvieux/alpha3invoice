import 'server-only'
import { createClient } from '@/lib/supabase/server'
import type { ExpenseInput } from './schema'

const GENERIC_SAVE_ERROR = 'No se pudo guardar el gasto. Inténtalo de nuevo.'
export type TaxLinesOutcome = { ok: true } | { ok: false; error: string }

// Reemplaza las líneas de IVA de un gasto y recalcula las sumas de cabecera.
export async function replaceTaxLines(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  expenseId: string,
  lines: ExpenseInput['lines']
): Promise<TaxLinesOutcome> {
  const { error: deleteError } = await supabase.from('expense_tax_lines').delete().eq('expense_id', expenseId).eq('tenant_id', tenantId)
  if (deleteError) return { ok: false, error: GENERIC_SAVE_ERROR }
  if (lines.length === 0) return { ok: true }
  const { error } = await supabase.from('expense_tax_lines').insert(
    lines.map((line) => ({
      tenant_id: tenantId,
      expense_id: expenseId,
      vat_rate: line.vatRate,
      base: line.base,
      vat_amount: line.vatAmount,
      surcharge_rate: line.surchargeRate,
      surcharge_amount: line.surchargeAmount,
    }))
  )
  if (error) return { ok: false, error: 'No se pudo guardar el desglose de IVA. Vuelve a guardar el gasto.' }
  return { ok: true }
}

