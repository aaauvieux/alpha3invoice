import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ChevronLeft, Download } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Card } from '@/components/ui/card'
import { AgingBar } from '@/features/statements/components/aging-bar'
import { AgingReport } from '@/features/statements/components/aging-report'
import { agingTotals } from '@/features/statements/aging'
import { getReceivables } from '@/features/statements/queries'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Antigüedad de saldos · Alpha3Invoice' }

type SearchParams = Promise<{ historicas?: string }>

export default function AntiguedadPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <Antiguedad searchParams={searchParams} />
    </Suspense>
  )
}

async function Antiguedad({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const { historicas } = await searchParams
  const includeLegacy = historicas === '1'

  const rows = await getReceivables(active.tenant.id)
  const totals = agingTotals(rows, includeLegacy)
  const toggleHref = includeLegacy ? '/informes/antiguedad' : '/informes/antiguedad?historicas=1'

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-2">
        <Link href="/informes" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" aria-hidden />
          Informes
        </Link>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Antigüedad de saldos</h1>
            <p className="text-sm text-muted-foreground">Facturas emitidas pendientes de cobro, agrupadas por días de retraso.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={toggleHref}
              aria-pressed={includeLegacy}
              className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3.5 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              {includeLegacy ? 'Ocultar facturas históricas' : 'Incluir facturas históricas'}
            </Link>
            <a
              href={`/informes/antiguedad/csv${includeLegacy ? '?historicas=1' : ''}`}
              className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3.5 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              <Download className="size-4" aria-hidden />
              Exportar CSV
            </a>
          </div>
        </div>
      </div>

      {includeLegacy ? null : (
        <Alert tone="info">
          Las facturas migradas de la app anterior no tienen cobros conciliados. Están ocultas por defecto; actívalas para verlas.
        </Alert>
      )}

      <Card className="p-5">
        <AgingBar totals={totals} label="Saldo pendiente por tramo de antigüedad" />
      </Card>

      <AgingReport rows={rows} includeLegacy={includeLegacy} />
    </div>
  )
}
