import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Download } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Amount, DataTable, SummaryGrid } from '@/components/data-table'
import { formatCurrency } from '@/lib/format'
import { todayInMadrid } from '@/lib/dates'
import { getActiveTenant } from '@/lib/tenant'
import { getPendingCollection } from '@/features/documents/queries'
import { getOverdueCollection } from '@/features/payments/queries'
import { methodLabel } from '@/features/payments/status'
import { byMethod, collectedByMonth, collectionStats, monthLabel, monthSeries, slowestCustomers, sumSales } from '@/features/reports/aggregate'
import { sumMoney } from '@/features/reports/money'
import { filtersQuery, parseReportFilters } from '@/features/reports/filters'
import { ReportFilterBar, yearOptions } from '@/features/reports/components/report-filters'
import { KpiCard } from '@/features/reports/components/kpi-card'
import { PrintButton } from '@/features/reports/components/print-button'
import { CollectionsChart } from '@/features/reports/components/report-charts'
import { ReportShell, ReportSkeleton, Section } from '@/features/reports/components/report-shell'
import { getCollectionFacts, getCustomerNames, getPaymentFacts, getSalesFacts } from '@/features/reports/queries'

export const metadata = { title: 'Cobros · Informes · Alpha3Invoice' }

type SearchParams = Promise<Record<string, string | undefined>>

export default function CobrosInformePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ReportSkeleton />}>
      <CobrosInforme searchParams={searchParams} />
    </Suspense>
  )
}

const DESCRIPTION = 'Qué has cobrado, cuánto tardan en pagarte y qué sigue pendiente. Los cobros de facturas históricas no están conciliados y se excluyen por defecto.'

async function CobrosInforme({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const todayYmd = todayInMadrid()
  const filters = parseReportFilters(await searchParams, { todayYmd, legacyByDefault: false })
  const years = yearOptions(filters.year, todayYmd)

  if (!filters.range) {
    return (
      <ReportShell title="Cobros" description={DESCRIPTION}>
        <ReportFilterBar basePath="/informes/cobros" filters={filters} years={years} showCompare={false} />
      </ReportShell>
    )
  }

  const tenantId = active.tenant.id
  const range = filters.range
  const scope = { range, includeLegacy: filters.includeLegacy }
  const [collections, payments, sales, names, pending, overdue] = await Promise.all([
    getCollectionFacts(tenantId, scope),
    getPaymentFacts(tenantId, range),
    getSalesFacts(tenantId, scope),
    getCustomerNames(tenantId),
    getPendingCollection(tenantId),
    getOverdueCollection(tenantId),
  ])

  const collected = sumMoney(payments.map((p) => p.amount))
  const stats = collectionStats(collections)
  const methods = byMethod(payments)
  const slow = slowestCustomers(collections, names)
  const invoicedByMonth = monthSeries(sales, range.months)
  const collectedMonths = collectedByMonth(payments, range.months)
  const chartData = range.months.map((month, index) => ({
    label: monthLabel(month),
    invoiced: invoicedByMonth[index]?.total ?? 0,
    collected: collectedMonths[index]?.total ?? 0,
  }))
  const invoicedTotal = sumSales(sales).total

  const query = filtersQuery(filters)

  return (
    <ReportShell title="Cobros" description={DESCRIPTION}>
      <ReportFilterBar
        basePath="/informes/cobros"
        filters={filters}
        years={years}
        showCompare={false}
        actions={
          <>
            <a
              href={`/informes/cobros/csv?${query}`}
              className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3.5 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              <Download className="size-4" aria-hidden />
              Exportar CSV
            </a>
            <PrintButton />
          </>
        }
      />

      <p className="text-sm text-muted-foreground">
        Periodo: <span className="font-medium text-foreground">{range.label}</span>
      </p>

      <section aria-label="Indicadores" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <KpiCard label="Cobrado en el periodo" value={formatCurrency(collected)} hint={`${payments.length} cobros`} />
        <KpiCard label="Días medios de cobro" value={`${stats.weightedDaysToPay.toLocaleString('es-ES')} días`} hint="Ponderado por importe" />
        <KpiCard label="Cobrado en plazo" value={`${(stats.onTimeShare * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`} hint="Por importe" />
        <KpiCard label="Retraso medio" value={`${stats.averageLateDays.toLocaleString('es-ES')} días`} hint="Sólo cobros tardíos" />
        <KpiCard label="Pendiente actual" value={formatCurrency(pending)} hint="Saldo abierto hoy" />
        <KpiCard label="Vencido actual" value={formatCurrency(overdue)} hint={overdue > 0 ? 'Pasado el vencimiento' : 'Nada vencido'} />
      </section>

      {range.months.length > 0 && (invoicedTotal !== 0 || collected !== 0) ? (
        <Card className="p-5">
          <h2 className="mb-4 text-sm font-semibold text-foreground">Facturado frente a cobrado</h2>
          <CollectionsChart data={chartData} />
        </Card>
      ) : (
        <Card className="p-8 text-center text-sm text-muted-foreground">No hay facturación ni cobros en este periodo.</Card>
      )}

      <Section title="Por medio de pago" note="Incluye el saldo a favor que aún no está aplicado a facturas.">
        <DataTable
          caption="Cobros por medio de pago"
          columns={[
            { key: 'method', header: 'Medio de pago' },
            { key: 'count', header: 'Nº cobros', align: 'right' },
            { key: 'amount', header: 'Importe', align: 'right' },
            { key: 'share', header: '% del total', align: 'right', hideOnMobile: true },
          ]}
          rows={methods.map((row) => ({
            id: row.method,
            primary: methodLabel(row.method),
            cells: {
              count: String(row.count),
              amount: <Amount value={row.amount} />,
              share: `${(row.share * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`,
            },
            mobile: { meta: `${row.count} cobros`, amount: <Amount value={row.amount} /> },
          }))}
          summary={<SummaryGrid items={[{ label: 'Total cobrado', value: formatCurrency(collected) }, { label: 'Cobros', value: String(payments.length) }]} />}
          empty={<p className="p-6 text-center text-sm text-muted-foreground">No hay cobros en este periodo.</p>}
        />
      </Section>

      <Section title="Clientes que más tardan en pagar" note="Días medios ponderados por importe, sólo cobros imputados a facturas.">
        <DataTable
          caption="Clientes que más tardan en pagar"
          columns={[
            { key: 'name', header: 'Cliente' },
            { key: 'count', header: 'Nº cobros', align: 'right', hideOnMobile: true },
            { key: 'collected', header: 'Cobrado', align: 'right' },
            { key: 'days', header: 'Días medios', align: 'right' },
          ]}
          rows={slow.map((row) => ({
            id: row.key || 'final',
            href: row.key ? `/clientes/${row.key}?tab=cuenta` : undefined,
            primary: row.name,
            cells: {
              count: String(row.count),
              collected: <Amount value={row.collected} />,
              days: `${row.weightedDaysToPay.toLocaleString('es-ES')} días`,
            },
            mobile: { meta: `${row.weightedDaysToPay.toLocaleString('es-ES')} días medios`, amount: <Amount value={row.collected} /> },
          }))}
          empty={<p className="p-6 text-center text-sm text-muted-foreground">No hay cobros imputados a facturas en este periodo.</p>}
        />
      </Section>
    </ReportShell>
  )
}
