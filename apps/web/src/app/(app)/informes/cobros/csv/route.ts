import { getActiveTenant } from '@/lib/tenant'
import { todayInMadrid } from '@/lib/dates'
import { csvFilename } from '@/lib/csv'
import { byMethod } from '@/features/reports/aggregate'
import { parseReportFilters } from '@/features/reports/filters'
import { methodsCsv } from '@/features/reports/exports'
import { getPaymentFacts } from '@/features/reports/queries'

// GET /informes/cobros/csv?...: cobros por medio de pago en CSV.
export async function GET(request: Request) {
  const active = await getActiveTenant()
  if (!active) return new Response('No autorizado', { status: 401 })
  const today = todayInMadrid()
  const filters = parseReportFilters(Object.fromEntries(new URL(request.url).searchParams), { todayYmd: today, legacyByDefault: false })
  if (!filters.range) return new Response(filters.error ?? 'Periodo no válido', { status: 400 })

  try {
    const payments = await getPaymentFacts(active.tenant.id, filters.range)
    return new Response(methodsCsv(byMethod(payments)), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${csvFilename('Cobros', today)}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('cobros csv', error instanceof Error ? error.name : 'unknown')
    return new Response('No se pudo exportar el informe.', { status: 500 })
  }
}
