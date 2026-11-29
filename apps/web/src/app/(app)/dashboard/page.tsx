import { Card } from '@/components/ui/card'
import { getActiveTenant } from '@/lib/tenant'
import { formatDate } from '@/lib/format'

export const metadata = { title: 'Inicio · Alpha3Invoice' }

const KPIS = [
  { label: 'Facturado este mes' },
  { label: 'Pendiente de cobro' },
  { label: 'Presupuestos abiertos' },
  { label: 'Gastos del mes' },
] as const

export default async function DashboardPage() {
  const active = await getActiveTenant()
  const today = formatDate(new Date())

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
            <p className="text-3xl font-semibold tracking-tight text-zinc-400" aria-label="Sin datos todavía">
              —
            </p>
          </Card>
        ))}
      </section>
    </div>
  )
}
