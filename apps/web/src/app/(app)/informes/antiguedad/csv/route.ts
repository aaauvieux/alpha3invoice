import { getActiveTenant } from '@/lib/tenant'
import { todayInMadrid } from '@/lib/dates'
import { csvFilename } from '@/lib/csv'
import { agingByCustomer, agingTotals, sortAging } from '@/features/statements/aging'
import { agingCsv } from '@/features/statements/exports'
import { getReceivables } from '@/features/statements/queries'

// GET /informes/antiguedad/csv?historicas=1: antigüedad de saldos por cliente en CSV.
export async function GET(request: Request) {
  const active = await getActiveTenant()
  if (!active) return new Response('No autorizado', { status: 401 })
  const includeLegacy = new URL(request.url).searchParams.get('historicas') === '1'
  const today = todayInMadrid()

  try {
    const rows = await getReceivables(active.tenant.id)
    const list = sortAging(agingByCustomer(rows, includeLegacy), 'total')
    const csv = agingCsv(list, agingTotals(rows, includeLegacy))
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${csvFilename('Antiguedad-saldos', today)}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('aging csv', error instanceof Error ? error.name : 'unknown')
    return new Response('No se pudo exportar la antigüedad.', { status: 500 })
  }
}
