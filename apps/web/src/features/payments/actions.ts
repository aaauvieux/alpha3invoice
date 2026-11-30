'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import * as z from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getActiveTenant } from '@/lib/tenant'
import { getCustomerOpenInvoices, getReceipt, type OpenInvoiceRow } from './queries'
import { PAYMENT_METHODS } from './status'
import { parseShareDays, shareDaysToSeconds } from '../documents/share/days'
import { receiptSignedUrl } from './pdf/receipt-service'

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string }

const UUID = z.uuid({ error: 'Identificador no válido.' })
const MONEY = z
  .number({ error: 'Importe no válido.' })
  .positive({ error: 'El importe debe ser mayor que cero.' })
  .max(1_000_000_000, { error: 'Importe fuera de rango.' })
  .refine((value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6, {
    error: 'Como máximo dos decimales.',
  })

const registerSchema = z.object({
  customer_id: UUID.nullable(),
  payment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'Fecha no válida.' }),
  amount: MONEY,
  method: z.enum(PAYMENT_METHODS.map((m) => m.value) as [string, ...string[]], { error: 'Medio de pago no válido.' }),
  reference: z.string().trim().max(120, { error: 'La referencia admite 120 caracteres.' }),
  notes: z.string().trim().max(500, { error: 'Las notas admiten 500 caracteres.' }),
  allocations: z.array(z.object({ document_id: UUID, amount: MONEY })).max(200),
})

// Error de la BD: el texto de la base de datos ya está en español y se muestra tal cual.
function dbMessage(message: string | undefined, fallback: string): string {
  const text = message?.trim()
  return text ? text : fallback
}

async function tenantOrNull(): Promise<string | null> {
  const active = await getActiveTenant()
  return active ? active.tenant.id : null
}

// Registra un cobro con su reparto (atómico en la BD). Redirige al recibo.
export async function registerPayment(input: unknown): Promise<ActionResult> {
  const tenantId = await tenantOrNull()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }

  const parsed = registerSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Datos no válidos.' }
  const d = parsed.data

  const supabase = await createClient()
  // p_customer es NULL sólo en cobros de facturas simplificadas sin cliente (la BD lo permite).
  const { data, error } = await supabase.rpc('register_payment', {
    p_tenant: tenantId,
    p_customer: d.customer_id as string,
    p_payment_date: d.payment_date,
    p_amount: d.amount,
    p_method: d.method,
    p_reference: d.reference || undefined,
    p_notes: d.notes || undefined,
    p_allocations: d.allocations,
  })
  if (error) {
    console.error('register_payment', error.code)
    return { ok: false, error: dbMessage(error.message, 'No se pudo registrar el cobro. Revisa los datos e inténtalo de nuevo.') }
  }

  revalidatePath('/cobros')
  revalidatePath('/facturas')
  revalidatePath('/dashboard')
  redirect(`/cobros/${data.id}?flash=cobro-registrado`)
}

// Anula un cobro (no se borra). Motivo obligatorio.
export async function cancelPayment(input: { id: string; reason: string }): Promise<ActionResult> {
  const tenantId = await tenantOrNull()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }
  const id = UUID.safeParse(input.id)
  if (!id.success) return { ok: false, error: 'Cobro no válido.' }
  const reason = input.reason.trim()
  if (!reason) return { ok: false, error: 'Indica el motivo de la anulación.' }
  if (reason.length > 300) return { ok: false, error: 'El motivo admite 300 caracteres.' }

  const supabase = await createClient()
  const { error } = await supabase.rpc('cancel_payment', { p_payment_id: id.data, p_reason: reason })
  if (error) {
    console.error('cancel_payment', error.code)
    return { ok: false, error: dbMessage(error.message, 'No se pudo anular el cobro.') }
  }
  revalidatePath(`/cobros/${id.data}`)
  revalidatePath('/cobros')
  revalidatePath('/facturas')
  revalidatePath('/dashboard')
  return { ok: true, id: id.data }
}

// Reparte el saldo a favor de un cobro entre facturas pendientes (inserta filas de reparto; la BD valida).
export async function applyUnapplied(input: { paymentId: string; allocations: { document_id: string; amount: number }[] }): Promise<ActionResult> {
  const tenantId = await tenantOrNull()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }
  const paymentId = UUID.safeParse(input.paymentId)
  if (!paymentId.success) return { ok: false, error: 'Cobro no válido.' }
  const rows = z.array(z.object({ document_id: UUID, amount: MONEY })).min(1, { error: 'Selecciona al menos una factura.' }).safeParse(input.allocations)
  if (!rows.success) return { ok: false, error: rows.error.issues[0]?.message ?? 'Reparto no válido.' }

  const supabase = await createClient()
  const { error } = await supabase.from('payment_allocations').insert(
    rows.data.map((row) => ({
      tenant_id: tenantId,
      payment_id: paymentId.data,
      document_id: row.document_id,
      amount: row.amount,
    }))
  )
  if (error) {
    console.error('applyUnapplied', error.code)
    return { ok: false, error: dbMessage(error.message, 'No se pudo aplicar el saldo a favor.') }
  }
  revalidatePath(`/cobros/${paymentId.data}`)
  revalidatePath('/cobros')
  revalidatePath('/facturas')
  revalidatePath('/dashboard')
  return { ok: true, id: paymentId.data }
}

// Facturas pendientes de un cliente, para el selector del formulario de cobro.
export async function loadOpenInvoices(customerId: string): Promise<OpenInvoiceRow[]> {
  const tenantId = await tenantOrNull()
  if (!tenantId) return []
  const id = UUID.safeParse(customerId)
  if (!id.success) return []
  return getCustomerOpenInvoices(tenantId, id.data)
}

// Enlace temporal al PDF de un recibo (7, 30 o 90 días). La URL no se guarda ni se registra en logs.
export async function createReceiptShareLink(input: { id: string; days: number }): Promise<{ ok: true; url: string; expiresAt: string } | { ok: false; error: string }> {
  const tenantId = await tenantOrNull()
  if (!tenantId) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }
  const id = UUID.safeParse(input.id)
  if (!id.success) return { ok: false, error: 'Cobro no válido.' }
  const days = parseShareDays(input.days)
  if (days === null) return { ok: false, error: 'El plazo debe ser de 7, 30 o 90 días.' }

  try {
    const receipt = await getReceipt(tenantId, id.data)
    if (!receipt) return { ok: false, error: 'El cobro no existe o no tienes acceso.' }
    const seconds = shareDaysToSeconds(days)
    const name = `Recibo-${(receipt.full_number ?? id.data).replace(/[^A-Za-z0-9._-]/g, '_')}.pdf`
    const url = await receiptSignedUrl(tenantId, id.data, name, seconds)
    return { ok: true, url, expiresAt: new Date(Date.now() + seconds * 1000).toISOString() }
  } catch (error) {
    console.error('createReceiptShareLink', error instanceof Error ? error.name : 'unknown')
    return { ok: false, error: 'No se pudo generar el enlace. Inténtalo de nuevo.' }
  }
}
