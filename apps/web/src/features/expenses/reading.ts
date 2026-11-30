import 'server-only'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { Json } from '@/lib/supabase/database.types'
import { DOCUMENTS_BUCKET } from '@/features/documents/pdf/image-loader'
import { normalizeFiscalId } from '@/lib/validators/nif'
import { belongsToTenant, mimeForAttachment } from './attachment'
import { readExpenseWithAi } from './ai'
import { listExpenseCategories, listSupplierOptions } from './queries'
import { fromCents, sumLines } from './totals'
import { replaceTaxLines } from './tax-lines'
import type { ReadOutcome } from './read-client'

// Lee el original de un gasto con IA y guarda cabecera, líneas e incidencias. Sigue pendiente de revisar.
// Lo invoca solo la ruta POST /api/gastos/[id]/leer (maxDuration 120 s), nunca una acción de servidor.
export async function readExpenseForTenant(tenantId: string, id: string): Promise<ReadOutcome> {
  const started = Date.now()
  const outcome = await runReading(tenantId, id)
  console.info('[gastos.leer]', JSON.stringify({ expenseId: id, ok: outcome.ok, durationMs: Date.now() - started, error: outcome.ok ? undefined : outcome.error }))
  return outcome
}

async function runReading(tenantId: string, id: string): Promise<ReadOutcome> {
  const supabase = await createClient()
  const { data: row } = await supabase
    .from('expenses')
    .select('id, status, attachment_path, supplier_id, category_id')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!row) return { ok: false, error: 'El gasto no existe o no tienes acceso.' }
  if (row.status !== 'pending_review') return { ok: false, error: 'Solo se puede leer un gasto pendiente de revisar.' }
  if (!row.attachment_path) return { ok: false, error: 'Este gasto no tiene factura adjunta.' }
  if (!belongsToTenant(row.attachment_path, tenantId)) return { ok: false, error: 'Fichero no válido.' }

  const mimeType = mimeForAttachment(row.attachment_path)
  if (!mimeType) return { ok: false, error: 'Formato de fichero no admitido.' }

  const { data: blob, error: downloadError } = await supabase.storage.from(DOCUMENTS_BUCKET).download(row.attachment_path)
  if (downloadError || !blob) return { ok: false, error: 'No se pudo abrir el fichero adjunto.' }
  const bytes = new Uint8Array(await blob.arrayBuffer())

  const [categories, suppliers] = await Promise.all([listExpenseCategories(tenantId, { activeOnly: true }), listSupplierOptions(tenantId)])
  const result = await readExpenseWithAi({
    file: { mimeType, bytes },
    categories: categories.map((c) => ({ id: c.id, name: c.name })),
    suppliers: suppliers.map((s) => ({ id: s.id, nif: s.nif })),
  })

  if (!result.ok) {
    await supabase
      .from('expenses')
      .update({ ai_extraction: null, ai_warnings: [result.error], updated_at: new Date().toISOString() })
      .eq('id', row.id)
      .eq('tenant_id', tenantId)
    revalidateExpense(row.id)
    return { ok: false, error: result.error }
  }

  const { extraction, warnings } = result
  const sums = sumLines(
    extraction.taxLines.map((line) => ({
      base: line.base ?? 0,
      vatAmount: line.vatAmount ?? 0,
      surchargeAmount: line.surchargeAmount ?? 0,
    }))
  )
  const { error: updateError } = await supabase
    .from('expenses')
    .update({
      // Metadatos de la lectura: modelo que la produjo, si fue un respaldo y las llamadas hechas.
      ai_extraction: { ...extraction, model: result.model, fallback: result.fallback, attempts: result.attempts } as unknown as Json,
      ai_warnings: warnings,
      supplier_id: result.supplierId ?? row.supplier_id,
      supplier_name: extraction.supplier.legalName,
      supplier_nif: extraction.supplier.nif ? normalizeFiscalId(extraction.supplier.nif) : null,
      invoice_number: extraction.invoiceNumber,
      issue_date: extraction.issueDate,
      operation_date: extraction.operationDate,
      due_date: extraction.dueDate,
      description: extraction.description,
      category_id: result.categoryId ?? row.category_id,
      irpf_rate: extraction.irpfRate ?? 0,
      irpf_amount: extraction.irpfAmount ?? 0,
      total: extraction.total ?? 0,
      tax_base: fromCents(sums.base),
      vat_total: fromCents(sums.vat),
      surcharge_total: fromCents(sums.surcharge),
      updated_at: new Date().toISOString(),
    })
    .eq('id', row.id)
    .eq('tenant_id', tenantId)
  if (updateError) return { ok: false, error: 'La lectura se hizo, pero no se pudo guardar. Repite la lectura.' }

  const replaced = await replaceTaxLines(
    supabase,
    tenantId,
    row.id,
    extraction.taxLines.map((line) => ({
      vatRate: line.vatRate ?? 0,
      base: line.base ?? 0,
      vatAmount: line.vatAmount ?? 0,
      surchargeRate: line.surchargeRate ?? 0,
      surchargeAmount: line.surchargeAmount ?? 0,
    }))
  )
  if (!replaced.ok) return replaced

  revalidateExpense(row.id)
  return { ok: true, warnings }
}

function revalidateExpense(id: string) {
  revalidatePath('/gastos')
  revalidatePath(`/gastos/${id}`)
  revalidatePath('/dashboard')
}
