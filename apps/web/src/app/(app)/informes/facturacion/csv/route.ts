import { getActiveTenant } from '@/lib/tenant'
import { todayInMadrid } from '@/lib/dates'
import { csvFilename } from '@/lib/csv'
import { groupSales, tableGranularity } from '@/features/reports/aggregate'
import { parseReportFilters } from '@/features/reports/filters'
import { periodsCsv } from '@/features/reports/exports'
import { getSalesFacts } from '@/features/reports/queries'

// GET /informes/facturacion/csv?...: facturación por periodo en CSV.
export async function GET(request: Request) {
  const active = await getActiveTenant()
  if (!active) return new Response('No autorizado', { status: 401 })
  const today = todayInMadrid()
  const filters = parseReportFilters(Object.fromEntries(new URL(request.url).searchParams), { todayYmd: today, legacyByDefault: true })
  if (!filters.range) return new Response(filters.error ?? 'Periodo no válido', { status: 400 })

  try {
    const sales = await getSalesFacts(active.tenant.id, { range: filters.range, includeLegacy: filters.includeLegacy })
    const rows = groupSales(sales, tableGranularity(filters.range.months.length))
    return csvResponse(periodsCsv(rows), csvFilename('Facturacion', today))
  } catch (error) {
    console.error('facturacion csv', error instanceof Error ? error.name : 'unknown')
    return new Response('No se pudo exportar el informe.', { status: 500 })
  }
}

function csvResponse(body: string, name: string): Response {
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'no-store',
    },
  })
}
