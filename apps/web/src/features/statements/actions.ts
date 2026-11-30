'use server'

import * as z from 'zod'
import { getActiveTenant } from '@/lib/tenant'
import { todayInMadrid } from '@/lib/dates'
import { parseShareDays, shareDaysToSeconds } from '../documents/share/days'
import { signedInvoiceUrl } from '../documents/pdf/service'
import { parsePreset, resolvePeriod } from './periods'
import { renderStatementPdfFor, storeStatementPdf } from './pdf/statement-service'
import { statementStamp } from './statement'
import { getCustomer } from '../customers/queries'

export type StatementShareResult = { ok: true; url: string; expiresAt: string } | { ok: false; error: string }

const UUID = z.uuid({ error: 'Cliente no válido.' })
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

// Nombre de descarga seguro para el enlace.
function downloadNameFor(customerName: string | null, customerId: string): string {
  const base = (customerName ?? customerId).normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `Estado-cuenta-${base || customerId}.pdf`
}

// Genera el estado de cuenta, lo guarda en el bucket privado y devuelve un enlace temporal.
// La URL no se guarda en la base de datos ni se registra en logs.
export async function createStatementShareLink(input: unknown): Promise<StatementShareResult> {
  const data = (input ?? {}) as Record<string, unknown>
  const customerId = UUID.safeParse(data.customerId)
  if (!customerId.success) return { ok: false, error: 'Cliente no válido.' }

  const days = parseShareDays(data.days)
  if (days === null) return { ok: false, error: 'El plazo debe ser de 7, 30 o 90 días.' }

  const desde = typeof data.desde === 'string' && DATE_ONLY.test(data.desde) ? data.desde : undefined
  const hasta = typeof data.hasta === 'string' && DATE_ONLY.test(data.hasta) ? data.hasta : undefined
  const resolved = resolvePeriod(parsePreset(typeof data.periodo === 'string' ? data.periodo : undefined), todayInMadrid(), {
    from: desde,
    to: hasta,
  })
  if (!resolved.ok) return { ok: false, error: resolved.error }

  const active = await getActiveTenant()
  if (!active) return { ok: false, error: 'Sesión no válida. Vuelve a entrar.' }
  const tenantId = active.tenant.id

  try {
    const customer = await getCustomer(tenantId, customerId.data)
    if (!customer) return { ok: false, error: 'El cliente no existe o no tienes acceso.' }

    const buffer = await renderStatementPdfFor(tenantId, customerId.data, resolved.period)
    if (!buffer) return { ok: false, error: 'No se pudo generar el estado de cuenta.' }

    const path = await storeStatementPdf(tenantId, customerId.data, statementStamp(new Date()), buffer)
    const seconds = shareDaysToSeconds(days)
    const url = await signedInvoiceUrl(path, downloadNameFor(customer.legal_name, customerId.data), seconds)
    return { ok: true, url, expiresAt: new Date(Date.now() + seconds * 1000).toISOString() }
  } catch (error) {
    console.error('createStatementShareLink failed', customerId.data, error instanceof Error ? error.name : 'unknown')
    return { ok: false, error: 'No se pudo generar el enlace. Inténtalo de nuevo.' }
  }
}
