'use server'

import { createClient } from '@/lib/supabase/server'
import { getActiveTenant } from '@/lib/tenant'
import { sanitizeSearch } from '@/features/customers/queries'
import { sanitizeSupplierSearch, supplierSearchExpression } from '@/features/suppliers/search'

type PaletteCustomer = { id: string; name: string; nif: string | null }
type PaletteInvoice = { id: string; number: string; customer: string | null; total: number; draft: boolean; simplified: boolean }
type PaletteSupplier = { id: string; name: string; nif: string | null }
export type PaletteResults = { customers: PaletteCustomer[]; suppliers: PaletteSupplier[]; invoices: PaletteInvoice[] }

const EMPTY: PaletteResults = { customers: [], suppliers: [], invoices: [] }

// Búsqueda de la paleta (Ctrl/⌘+K): clientes por nombre o NIF, facturas por número o cliente.
// tenant_id sale siempre de la sesión; el texto se sanea antes de entrar en el filtro.
export async function searchPalette(raw: string): Promise<PaletteResults> {
  const q = sanitizeSearch(raw)
  const supplierQ = sanitizeSupplierSearch(raw)
  if (q.length < 2) return EMPTY

  const active = await getActiveTenant()
  if (!active) return EMPTY
  const tenantId = active.tenant.id
  const supabase = await createClient()

  const supplierFilter = supplierSearchExpression(supplierQ)
  const [customers, suppliers, invoices] = await Promise.all([
    supabase
      .from('customers')
      .select('id, legal_name, nif')
      .eq('tenant_id', tenantId)
      .or(`legal_name.ilike.%${q}%,nif.ilike.%${q}%`)
      .order('legal_name', { ascending: true })
      .limit(5),
    supabase
      .from('suppliers')
      .select('id, legal_name, nif')
      .eq('tenant_id', tenantId)
      .or(supplierFilter ?? 'id.is.null')
      .order('legal_name', { ascending: true })
      .limit(5),
    supabase
      .from('documents')
      .select('id, full_number, customer_name, total, status, invoice_type')
      .eq('tenant_id', tenantId)
      .eq('doc_type', 'invoice')
      .or(`full_number.ilike.%${q}%,customer_name.ilike.%${q}%`)
      .order('issue_date', { ascending: false, nullsFirst: true })
      .limit(5),
  ])

  return {
    customers: (customers.data ?? []).map((row) => ({ id: row.id, name: row.legal_name, nif: row.nif })),
    suppliers: (suppliers.data ?? []).map((row) => ({ id: row.id, name: row.legal_name, nif: row.nif })),
    invoices: (invoices.data ?? []).map((row) => ({
      id: row.id,
      number: row.full_number ?? 'Borrador',
      customer: row.customer_name,
      total: Number(row.total),
      draft: row.status === 'draft',
      simplified: row.invoice_type === 'F2',
    })),
  }
}
