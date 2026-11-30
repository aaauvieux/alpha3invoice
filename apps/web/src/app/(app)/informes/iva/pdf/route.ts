import { getActiveTenant } from '@/lib/tenant'
import { todayInMadrid } from '@/lib/dates'
import { ivaFilters } from '@/features/reports/filters'
import { renderVatPdfFor } from '@/features/reports/pdf/vat-service'

// GET /informes/iva/pdf?periodo=q1..q4&year=...: resumen trimestral de IVA en PDF.
export async function GET(request: Request) {
  const active = await getActiveTenant()
  if (!active) return new Response('No autorizado', { status: 401 })
  const today = todayInMadrid()
  const filters = ivaFilters(Object.fromEntries(new URL(request.url).searchParams), today)
  if (!filters.range) return new Response(filters.error ?? 'Periodo no válido', { status: 400 })

  try {
    const buffer = await renderVatPdfFor(active.tenant.id, filters.range, filters.includeLegacy, today)
    const name = `Resumen-IVA-${filters.range.label.replace(/\s+/g, '-')}.pdf`
    return new Response(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${name}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('iva pdf', error instanceof Error ? error.name : 'unknown')
    return new Response('No se pudo generar el resumen de IVA. Inténtalo de nuevo.', { status: 500 })
  }
}
