import { getActiveTenant } from '@/lib/tenant'
import { todayInMadrid } from '@/lib/dates'
import { getCustomer } from '@/features/customers/queries'
import { periodFromParams } from '@/features/statements/exports'
import { renderStatementPdfFor } from '@/features/statements/pdf/statement-service'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// GET /clientes/[id]/estado/pdf?periodo=&desde=&hasta=: estado de cuenta en PDF, generado al momento.
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  if (!UUID.test(id)) return new Response('No encontrado', { status: 404 })
  const active = await getActiveTenant()
  if (!active) return new Response('No autorizado', { status: 401 })
  const tenantId = active.tenant.id

  const params = new URL(request.url).searchParams
  const resolved = periodFromParams(
    { periodo: params.get('periodo'), desde: params.get('desde'), hasta: params.get('hasta') },
    todayInMadrid()
  )
  if (!resolved.ok) return new Response(resolved.error, { status: 400 })

  try {
    const customer = await getCustomer(tenantId, id)
    if (!customer) return new Response('No encontrado', { status: 404 })
    const buffer = await renderStatementPdfFor(tenantId, id, resolved.period)
    if (!buffer) return new Response('No encontrado', { status: 404 })
    const name = `Estado-cuenta-${(customer.legal_name.normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')) || id}.pdf`
    return new Response(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${name}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('statement pdf', id, error instanceof Error ? error.name : 'unknown')
    return new Response('No se pudo generar el estado de cuenta. Inténtalo de nuevo.', { status: 500 })
  }
}
