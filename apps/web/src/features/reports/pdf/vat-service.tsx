import 'server-only'
import { renderToBuffer } from '@react-pdf/renderer'
import { createClient } from '@/lib/supabase/server'
import { formatDateOnly } from '@/lib/dates'
import { resolveTenantTemplate } from '../../branding/queries'
import { loadBackgroundImage, loadBackgroundOrWarn } from '../../documents/pdf/logo'
import { irpfByCustomer, vatSummary } from '../aggregate'
import { buildVatReportModel } from '../vat-report'
import type { ReportRange } from '../range'
import { getSalesFacts, getVatFacts } from '../queries'
import { VatDocument } from './vat-document'

// Resumen trimestral de IVA en PDF, con la plantilla de factura de la empresa.
export async function renderVatPdfFor(tenantId: string, range: ReportRange, includeLegacy: boolean, todayYmd: string): Promise<Buffer> {
  const supabase = await createClient()
  const { data: tenant, error } = await supabase.from('tenants').select('legal_name, nif').eq('id', tenantId).single()
  if (error) throw new Error(`No se pudo cargar la empresa: ${error.message}`)

  const scope = { range, includeLegacy }
  const [vat, sales, template] = await Promise.all([
    getVatFacts(tenantId, scope),
    getSalesFacts(tenantId, scope),
    resolveTenantTemplate(tenantId, 'invoice'),
  ])
  const background = template.backgroundPath
    ? await loadBackgroundOrWarn(template.backgroundPath, (path) => loadBackgroundImage(supabase, path))
    : null

  const model = buildVatReportModel({
    company: { name: tenant.legal_name, nif: tenant.nif },
    quarter: range.label,
    generatedOn: formatDateOnly(todayYmd, 'short'),
    summary: vatSummary(vat),
    irpf: irpfByCustomer(sales),
  })

  return renderToBuffer(<VatDocument model={model} background={background} margins={template.marginsPt} footerText={template.footerText} />)
}
