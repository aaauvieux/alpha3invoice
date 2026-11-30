'use server'

import { revalidatePath } from 'next/cache'
import * as z from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getActiveTenant } from '@/lib/tenant'
import { PAYMENT_METHODS } from '../payments/status'
import { checkAllocations, type Allocation } from './allocation'
import { openExpensesOfSupplier } from './queries'

export type SupplierPaymentResult = { ok: true; id: string } | { ok: false; error: string }
export type OpenExpenseOption = {
  id: string
  invoiceNumber: string | null
  issueDate: string | null
  dueDate: string | null
  total: number
  pending: number
}

const UUID = z.uuid({ error: 'Identificador no válido.' })
const MONEY = z
  .number({ error: 'Importe no válido.' })
  .positive({ error: 'El importe debe ser mayor que cero.' })
  .max(1_000_000_000, { error: 'Importe fuera de rango.' })
  .refine((value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6, { error: 'Como máximo dos decimales.' })

const registerSchema = z.object({
  supplier_id: UUID,
  payment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'Fecha no válida.' }),
  amount: MONEY,
  method: z.enum(PAYMENT_METHODS.map((m) => m.value) as [string, ...string[]], { error: 'Medio de pago no válido.' }),
  reference: z.string().trim().max(120, { error: 'La referencia admite 120 caracteres.' }),
  notes: z.string().trim().max(500, { error: 'Las notas admiten 500 caracteres.' }),
  allocations: z.array(z.object({ expense_id: UUID, amount: MONEY })).max(200),
})

const cancelSchema = z.object({
  payment_id: UUID,
  reason: z.string().trim().min(3, { error: 'Indica el motivo (mínimo 3 caracteres).' }).max(200, { error: 'El motivo admite 200 caracteres.' }),
})

// Mensaje de la base de datos (ya en español) o un texto genérico.
function dbMessage(message: string | undefined, fallback: string): string {
  const text = message?.trim()
  return text ? text : fallback
}

async function tenantOrNull(): Promise<string | null> {
  const active = await getActiveTenant()
  return active ? active.tenant.id : null
}

function revalidatePayments(id?: string) {
  revalidatePath('/pagos')
  if (id) revalidatePath(`/pagos/${id}`)
  revalidatePath('/gastos', 'layout')
  revalidatePath('/proveedores', 'layout')
  revalidatePath('/dashboard')
}

// Gastos confirmados con saldo de un proveedor, para repartir el pago (el más antiguo primero).
export async function loadOpenExpenses(supplierId: string): Promise<{ ok: true; items: OpenExpenseOption[] } | { ok: false; error: string }> {
  const tenantId = await tenantOrNull()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }
  const parsed = UUID.safeParse(supplierId)
  if (!parsed.success) return { ok: false, error: 'Proveedor no válido.' }
  const rows = await openExpensesOfSupplier(tenantId, parsed.data)
  return {
    ok: true,
    items: rows.map((r) => ({ id: r.id, invoiceNumber: r.invoiceNumber, issueDate: r.issueDate, dueDate: r.dueDate, total: r.total, pending: r.pending })),
  }
}

// Registra el pago con su reparto. Antes de llamar a la base de datos se comprueba el reparto contra los gastos abiertos.
export async function registerSupplierPayment(input: unknown): Promise<SupplierPaymentResult> {
  const tenantId = await tenantOrNull()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }

  const parsed = registerSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos no válidos.' }
  const d = parsed.data

  const open = await openExpensesOfSupplier(tenantId, d.supplier_id)
  const allocations: Allocation[] = d.allocations.map((a) => ({ expenseId: a.expense_id, amount: a.amount }))
  const check = checkAllocations(d.amount, allocations, open)
  if (!check.ok) return { ok: false, error: check.error }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('register_supplier_payment', {
    p_tenant: tenantId,
    p_supplier: d.supplier_id,
    p_payment_date: d.payment_date,
    p_amount: d.amount,
    p_method: d.method,
    p_reference: d.reference || undefined,
    p_notes: d.notes || undefined,
    p_allocations: allocations.map((a) => ({ expense_id: a.expenseId, amount: a.amount })),
  })
  if (error || !data) return { ok: false, error: dbMessage(error?.message, 'No se pudo registrar el pago.') }

  const id = (data as { id: string }).id
  revalidatePayments(id)
  return { ok: true, id }
}

// Anula un pago con motivo. Libera los gastos que tenía repartidos.
export async function cancelSupplierPayment(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const tenantId = await tenantOrNull()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }
  const parsed = cancelSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos no válidos.' }

  const supabase = await createClient()
  const { error } = await supabase.rpc('cancel_supplier_payment', { p_payment_id: parsed.data.payment_id, p_reason: parsed.data.reason })
  if (error) return { ok: false, error: dbMessage(error.message, 'No se pudo anular el pago.') }

  revalidatePayments(parsed.data.payment_id)
  return { ok: true }
}
