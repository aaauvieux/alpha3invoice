import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/supabase/fetch-all'
import type { ReportRange } from './range'
import type { CollectionFact, PaymentFact, ProductFact, SaleFact, VatFact } from './aggregate'

// Lecturas de las vistas de informes. RLS (security invoker) limita las filas a la empresa activa.
// Todas las consultas paginan y tienen un orden total, para que la paginación no repita ni salte filas.

type Scope = { range: ReportRange; includeLegacy: boolean }

function legacyFilter<Q extends { eq: (c: string, v: boolean) => Q }>(query: Q, includeLegacy: boolean): Q {
  return includeLegacy ? query : query.eq('is_legacy', false)
}

const num = (value: number | null | undefined): number => Number(value ?? 0)

export async function getSalesFacts(tenantId: string, { range, includeLegacy }: Scope): Promise<SaleFact[]> {
  const supabase = await createClient()
  const rows = await fetchAll((from, to) =>
    legacyFilter(
      supabase
        .from('sales_facts')
        .select('document_id, doc_type, invoice_type, full_number, issue_date, operation_date, customer_id, customer_name, customer_nif, tax_base, vat_total, surcharge_total, irpf_amount, total, is_legacy')
        .eq('tenant_id', tenantId)
        .gte('issue_date', range.from)
        .lte('issue_date', range.to),
      includeLegacy
    )
      .order('document_id', { ascending: true })
      .range(from, to)
  )
  return rows.map((row) => ({
    documentId: row.document_id ?? '',
    docType: row.doc_type ?? 'invoice',
    invoiceType: row.invoice_type,
    fullNumber: row.full_number,
    issueDate: row.issue_date ?? '',
    operationDate: row.operation_date,
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerNif: row.customer_nif,
    taxBase: num(row.tax_base),
    vatTotal: num(row.vat_total),
    surchargeTotal: num(row.surcharge_total),
    irpfAmount: num(row.irpf_amount),
    total: num(row.total),
    isLegacy: row.is_legacy === true,
  }))
}

export async function getVatFacts(tenantId: string, { range, includeLegacy }: Scope): Promise<VatFact[]> {
  const supabase = await createClient()
  const rows = await fetchAll((from, to) =>
    legacyFilter(
      supabase
        .from('vat_facts')
        .select('document_id, doc_type, invoice_type, full_number, issue_date, customer_name, customer_nif, base, vat_rate, vat_amount, surcharge_rate, surcharge_amount, rate_estimated, is_legacy')
        .eq('tenant_id', tenantId)
        .gte('issue_date', range.from)
        .lte('issue_date', range.to),
      includeLegacy
    )
      .order('document_id', { ascending: true })
      .order('vat_rate', { ascending: true })
      .order('surcharge_rate', { ascending: true })
      .order('rate_estimated', { ascending: true })
      .range(from, to)
  )
  return rows.map((row) => ({
    documentId: row.document_id ?? '',
    docType: row.doc_type ?? 'invoice',
    invoiceType: row.invoice_type,
    fullNumber: row.full_number,
    issueDate: row.issue_date ?? '',
    customerName: row.customer_name,
    customerNif: row.customer_nif,
    base: num(row.base),
    vatRate: num(row.vat_rate),
    vatAmount: num(row.vat_amount),
    surchargeRate: num(row.surcharge_rate),
    surchargeAmount: num(row.surcharge_amount),
    rateEstimated: row.rate_estimated === true,
    isLegacy: row.is_legacy === true,
  }))
}

export async function getProductFacts(tenantId: string, { range, includeLegacy }: Scope): Promise<ProductFact[]> {
  const supabase = await createClient()
  const rows = await fetchAll((from, to) =>
    legacyFilter(
      supabase
        .from('product_sales_facts')
        .select('line_id, document_id, doc_type, issue_date, product_id, product_name, quantity, line_base, is_legacy')
        .eq('tenant_id', tenantId)
        .gte('issue_date', range.from)
        .lte('issue_date', range.to),
      includeLegacy
    )
      .order('line_id', { ascending: true })
      .range(from, to)
  )
  return rows.map((row) => ({
    lineId: row.line_id ?? '',
    documentId: row.document_id ?? '',
    docType: row.doc_type ?? 'invoice',
    issueDate: row.issue_date ?? '',
    productId: row.product_id,
    productName: row.product_name,
    quantity: num(row.quantity),
    lineBase: num(row.line_base),
    isLegacy: row.is_legacy === true,
  }))
}

export async function getCollectionFacts(tenantId: string, { range, includeLegacy }: Scope): Promise<CollectionFact[]> {
  const supabase = await createClient()
  const rows = await fetchAll((from, to) =>
    legacyFilter(
      supabase
        .from('collection_facts')
        .select('allocation_id, payment_id, payment_date, method, customer_id, amount, days_to_pay, days_late, is_legacy')
        .eq('tenant_id', tenantId)
        .gte('payment_date', range.from)
        .lte('payment_date', range.to),
      includeLegacy
    )
      .order('allocation_id', { ascending: true })
      .range(from, to)
  )
  return rows.map((row) => ({
    allocationId: row.allocation_id ?? '',
    paymentId: row.payment_id ?? '',
    paymentDate: row.payment_date ?? '',
    method: row.method ?? 'other',
    customerId: row.customer_id,
    amount: num(row.amount),
    daysToPay: num(row.days_to_pay),
    daysLate: num(row.days_late),
    isLegacy: row.is_legacy === true,
  }))
}

// Cobros registrados en el periodo, incluido el saldo a favor sin aplicar (cobros activos).
export async function getPaymentFacts(tenantId: string, range: ReportRange): Promise<PaymentFact[]> {
  const supabase = await createClient()
  const rows = await fetchAll((from, to) =>
    supabase
      .from('payment_summaries')
      .select('payment_id, payment_date, method, amount, customer_id')
      .eq('tenant_id', tenantId)
      .eq('status', 'active')
      .gte('payment_date', range.from)
      .lte('payment_date', range.to)
      .order('payment_id', { ascending: true })
      .range(from, to)
  )
  return rows.map((row) => ({
    paymentId: row.payment_id ?? '',
    paymentDate: row.payment_date ?? '',
    method: row.method ?? 'other',
    amount: num(row.amount),
    customerId: row.customer_id,
  }))
}

// Nombres de clientes del tenant (para los rankings de cobro).
export async function getCustomerNames(tenantId: string): Promise<Map<string, string>> {
  const supabase = await createClient()
  const rows = await fetchAll((from, to) =>
    supabase
      .from('customers')
      .select('id, legal_name')
      .eq('tenant_id', tenantId)
      .order('id', { ascending: true })
      .range(from, to)
  )
  return new Map(rows.map((row) => [row.id, row.legal_name]))
}
