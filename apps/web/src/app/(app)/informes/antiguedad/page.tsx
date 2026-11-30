import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Download } from 'lucide-react'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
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
      <Breadcrumbs items={[{ label: 'Informes', href: '/informes' }, { label: 'Antigüedad de saldos' }]} />
      <PageHeader
        title="Antigüedad de saldos"
        description="Facturas emitidas pendientes de cobro, agrupadas por días de retraso."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={toggleHref}>{includeLegacy ? 'Ocultar facturas históricas' : 'Incluir facturas históricas'}</Link>
            </Button>
            <Button variant="outline" asChild>
              <a href={`/informes/antiguedad/csv${includeLegacy ? '?historicas=1' : ''}`}>
                <Download data-icon="inline-start" aria-hidden />
                Exportar CSV
              </a>
            </Button>
          </>
        }
      />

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
