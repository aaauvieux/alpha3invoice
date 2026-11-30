import 'server-only'
import { renderToBuffer } from '@react-pdf/renderer'
import { createClient } from '@/lib/supabase/server'
import { todayInMadrid, formatDateOnly } from '@/lib/dates'
import { getCustomer } from '@/features/customers/queries'
import { resolveTenantTemplate } from '../../branding/queries'
import { DOCUMENTS_BUCKET, loadBackgroundImage, loadBackgroundOrWarn } from '../../documents/pdf/logo'
import { getCustomerOverdueRows, getStatementRows } from '../queries'
import { buildStatementModel, toStatementLines } from '../statement'
import type { Period } from '../periods'
import { StatementDocument } from './statement-document'

// Ruta privada del estado: <tenant>/statements/<cliente>/<sello>.pdf (un fichero por generación).
export function statementPdfPath(tenantId: string, customerId: string, stamp: string): string {
  return `${tenantId}/statements/${customerId}/${stamp}.pdf`
}

// Genera el estado de cuenta en memoria con la plantilla de factura. Null si el cliente no existe o no hay acceso.
export async function renderStatementPdfFor(
  tenantId: string,
  customerId: string,
  period: Period,
  todayYmd: string = todayInMadrid()
): Promise<Buffer | null> {
  const customer = await getCustomer(tenantId, customerId)
  if (!customer) return null

  const supabase = await createClient()
  const { data: tenant, error } = await supabase.from('tenants').select('legal_name, nif').eq('id', tenantId).single()
  if (error) throw new Error(`No se pudo cargar la empresa: ${error.message}`)

  const [rows, overdue, template] = await Promise.all([
    getStatementRows(tenantId, customerId, period.from, period.to),
    getCustomerOverdueRows(tenantId, customerId),
    resolveTenantTemplate(tenantId, 'invoice'),
  ])
  const background = template.backgroundPath
    ? await loadBackgroundOrWarn(template.backgroundPath, (path) => loadBackgroundImage(supabase, path))
    : null

  const model = buildStatementModel({
    issuer: { name: tenant.legal_name, nif: tenant.nif },
    customer: { name: customer.legal_name, nif: customer.nif },
    periodLabel: period.label,
    from: period.from,
    to: period.to,
    generatedOn: formatDateOnly(todayYmd, 'short'),
    lines: toStatementLines(rows),
    overdue,
  })

  return renderToBuffer(
    <StatementDocument model={model} background={background} margins={template.marginsPt} footerText={template.footerText} />
  )
}

// Guarda el PDF generado en el bucket privado y devuelve su ruta.
export async function storeStatementPdf(tenantId: string, customerId: string, stamp: string, buffer: Buffer): Promise<string> {
  const path = statementPdfPath(tenantId, customerId, stamp)
  const supabase = await createClient()
  const { error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(path, new Uint8Array(buffer), { contentType: 'application/pdf', upsert: false })
  if (error) throw new Error(`No se pudo guardar el estado de cuenta: ${error.message}`)
  return path
}
