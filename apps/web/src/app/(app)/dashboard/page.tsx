import { Card } from '@/components/ui/card'
import { getActiveTenant } from '@/lib/tenant'
import { formatCurrency } from '@/lib/format'
import { formatTimestamp, todayInMadrid } from '@/lib/dates'
import { getMonthlyIssuedTotal, getPendingCollection } from '@/features/documents/queries'

export const metadata = { title: 'Inicio · Alpha3Invoice' }

export default async function DashboardPage() {
  const active = await getActiveTenant()
  const now = new Date()
  const today = formatTimestamp(now)
  const tenantId = active?.tenant.id

  // Facturado este mes y pendiente de cobro. Presupuestos y gastos llegan en entregas posteriores.
  const [issuedThisMonth, pending] = tenantId
    ? await Promise.all([getMonthlyIssuedTotal(tenantId, todayInMadrid(now)), getPendingCollection(tenantId)])
    : [null, null]

  const KPIS = [
    { label: 'Facturado este mes', value: issuedThisMonth === null ? '—' : formatCurrency(issuedThisMonth) },
    { label: 'Pendiente de cobro', value: pending === null ? '—' : formatCurrency(pending) },
    { label: 'Presupuestos abiertos', value: '—' },
    { label: 'Gastos del mes', value: '—' },
  ] as const

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Bienvenido, {active?.tenant.legal_name}
        </h1>
        <p className="text-sm text-zinc-500">Resumen a {today}</p>
      </header>

      <section aria-label="Indicadores clave" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KPIS.map((kpi) => (
          <Card key={kpi.label} className="space-y-3 p-5">
            <p className="text-sm font-medium text-zinc-600">{kpi.label}</p>
            <p
              className={`text-3xl font-semibold tracking-tight tabular-nums ${kpi.value === '—' ? 'text-zinc-400' : 'text-zinc-900'}`}
              aria-label={kpi.value === '—' ? 'Sin datos todavía' : undefined}
            >
              {kpi.value}
            </p>
          </Card>
        ))}
      </section>
    </div>
  )
}
