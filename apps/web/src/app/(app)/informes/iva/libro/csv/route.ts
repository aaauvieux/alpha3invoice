import { getActiveTenant } from '@/lib/tenant'
import { todayInMadrid } from '@/lib/dates'
import { csvFilename } from '@/lib/csv'
import { vatBook } from '@/features/reports/aggregate'
import { ivaFilters } from '@/features/reports/filters'
import { libroCsv } from '@/features/reports/exports'
import { getSalesFacts, getVatFacts } from '@/features/reports/queries'

// GET /informes/iva/libro/csv?periodo=q1..q4&year=...: libro registro de facturas expedidas en CSV.
export async function GET(request: Request) {
  const active = await getActiveTenant()
  if (!active) return new Response('No autorizado', { status: 401 })
  const today = todayInMadrid()
  const filters = ivaFilters(Object.fromEntries(new URL(request.url).searchParams), today)
  if (!filters.range) return new Response(filters.error ?? 'Periodo no válido', { status: 400 })

  try {
    const scope = { range: filters.range, includeLegacy: filters.includeLegacy }
    const [vat, sales] = await Promise.all([getVatFacts(active.tenant.id, scope), getSalesFacts(active.tenant.id, scope)])
    const quarter = filters.range.label.replace(/\s+/g, '-')
    return new Response(libroCsv(vatBook(vat, sales)), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${csvFilename(`Libro-registro-${quarter}`, today)}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('libro csv', error instanceof Error ? error.name : 'unknown')
    return new Response('No se pudo exportar el libro registro.', { status: 500 })
  }
}
