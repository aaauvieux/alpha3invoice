import { getActiveTenant } from '@/lib/tenant'
import { csvFilename } from '@/lib/csv'
import { isValidDateOnly, todayInMadrid } from '@/lib/dates'
import { getSupplier } from '@/features/suppliers/queries'
import { supplierStatementRows } from '@/features/supplier-payments/queries'
import { supplierStatementCsv, toSupplierStatementLines } from '@/features/supplier-payments/statement'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// GET /proveedores/[id]/estado/csv?desde=&hasta=: estado de cuenta del proveedor en CSV (Excel en español).
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  if (!UUID.test(id)) return new Response('No encontrado', { status: 404 })
  const active = await getActiveTenant()
  if (!active) return new Response('No autorizado', { status: 401 })
  const tenantId = active.tenant.id

  const params = new URL(request.url).searchParams
  const today = todayInMadrid()
  const from = params.get('desde') ?? `${today.slice(0, 4)}-01-01`
  const to = params.get('hasta') ?? today
  if (!isValidDateOnly(from) || !isValidDateOnly(to) || from > to) return new Response('Periodo no válido.', { status: 400 })

  try {
    const supplier = await getSupplier(tenantId, id)
    if (!supplier) return new Response('No encontrado', { status: 404 })
    const rows = await supplierStatementRows(tenantId, id, from, to)
    const csv = supplierStatementCsv(toSupplierStatementLines(rows))
    const name = csvFilename(`Estado-cuenta-proveedor-${supplier.legal_name}`, today)
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${name}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('supplier statement csv', id, error instanceof Error ? error.name : 'unknown')
    return new Response('No se pudo exportar el estado de cuenta.', { status: 500 })
  }
}
