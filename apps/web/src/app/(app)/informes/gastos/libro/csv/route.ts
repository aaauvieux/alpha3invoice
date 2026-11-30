import { getActiveTenant } from '@/lib/tenant'
import { todayInMadrid } from '@/lib/dates'
import { csvFilename } from '@/lib/csv'
import { parseReportFilters } from '@/features/reports/filters'
import { buildBook } from '@/features/reports/expense-aggregate'
import { getExpenseFacts } from '@/features/reports/expense-queries'
import { bookCsv } from '@/features/reports/expense-book-csv'

// GET /informes/gastos/libro/csv?periodo=&year=...: libro de facturas recibidas en CSV.
export async function GET(request: Request) {
  const active = await getActiveTenant()
  if (!active) return new Response('No autorizado', { status: 401 })
  const today = todayInMadrid()
  const filters = parseReportFilters(Object.fromEntries(new URL(request.url).searchParams), { todayYmd: today, legacyByDefault: false })
  if (!filters.range) return new Response(filters.error ?? 'Periodo no válido', { status: 400 })

  try {
    const book = buildBook(await getExpenseFacts(active.tenant.id, filters.range))
    const period = filters.range.label.replace(/\s+/g, '-')
    return new Response(bookCsv(book), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${csvFilename(`Libro-facturas-recibidas-${period}`, today)}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('libro gastos csv', error instanceof Error ? error.name : 'unknown')
    return new Response('No se pudo exportar el libro de facturas recibidas.', { status: 500 })
  }
}
