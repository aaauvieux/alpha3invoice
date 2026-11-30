import { getActiveTenant } from '@/lib/tenant'
import { todayInMadrid } from '@/lib/dates'
import { csvFilename } from '@/lib/csv'
import { getCustomer } from '@/features/customers/queries'
import { ledgerCsv, periodFromParams } from '@/features/statements/exports'
import { getStatementRows } from '@/features/statements/queries'
import { toStatementLines } from '@/features/statements/statement'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// GET /clientes/[id]/estado/csv?periodo=&desde=&hasta=: movimientos del cliente en CSV (Excel en español).
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  if (!UUID.test(id)) return new Response('No encontrado', { status: 404 })
  const active = await getActiveTenant()
  if (!active) return new Response('No autorizado', { status: 401 })
  const tenantId = active.tenant.id

  const params = new URL(request.url).searchParams
  const today = todayInMadrid()
  const resolved = periodFromParams({ periodo: params.get('periodo'), desde: params.get('desde'), hasta: params.get('hasta') }, today)
  if (!resolved.ok) return new Response(resolved.error, { status: 400 })

  try {
    const customer = await getCustomer(tenantId, id)
    if (!customer) return new Response('No encontrado', { status: 404 })
    const rows = await getStatementRows(tenantId, id, resolved.period.from, resolved.period.to)
    const csv = ledgerCsv(toStatementLines(rows))
    const name = csvFilename(`Estado-cuenta-${customer.legal_name}`, today)
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${name}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('statement csv', id, error instanceof Error ? error.name : 'unknown')
    return new Response('No se pudo exportar el estado de cuenta.', { status: 500 })
  }
}
