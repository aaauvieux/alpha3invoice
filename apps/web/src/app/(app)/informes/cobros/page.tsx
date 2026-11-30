import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Download } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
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
        <Card className="gap-0 overflow-hidden p-0">
          {methods.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">No hay cobros en este periodo.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col">Medio de pago</TableHead>
                    <TableHead scope="col" className="text-right">Nº cobros</TableHead>
                    <TableHead scope="col" className="text-right">Importe</TableHead>
                    <TableHead scope="col" className="text-right">% del total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {methods.map((row) => (
                    <TableRow key={row.method}>
                      <TableCell className="font-medium">{methodLabel(row.method)}</TableCell>
                      <TableCell className="num text-right">{row.count}</TableCell>
                      <TableCell className="num text-right font-medium">{formatCurrency(row.amount)}</TableCell>
                      <TableCell className="num text-right">{(row.share * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell className="font-semibold">Total</TableCell>
                    <TableCell className="num text-right font-semibold">{payments.length}</TableCell>
                    <TableCell className="num text-right font-semibold">{formatCurrency(collected)}</TableCell>
                    <TableCell className="num text-right font-semibold">100 %</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          )}
        </Card>
      </Section>

      <Section title="Clientes que más tardan en pagar" note="Días medios ponderados por importe, sólo cobros imputados a facturas.">
        <Card className="gap-0 overflow-hidden p-0">
          {slow.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">No hay cobros imputados a facturas en este periodo.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col">Cliente</TableHead>
                    <TableHead scope="col" className="text-right">Nº cobros</TableHead>
                    <TableHead scope="col" className="text-right">Cobrado</TableHead>
                    <TableHead scope="col" className="text-right">Días medios</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {slow.map((row) => (
                    <TableRow key={row.key || 'final'}>
                      <TableCell className="font-medium">
                        {row.key ? (
                          <Link href={`/clientes/${row.key}?tab=cuenta`} className="text-brand underline-offset-4 hover:underline">
                            {row.name}
                          </Link>
                        ) : (
                          <span className="italic text-muted-foreground">{row.name}</span>
                        )}
                      </TableCell>
                      <TableCell className="num text-right">{row.count}</TableCell>
                      <TableCell className="num text-right">{formatCurrency(row.collected)}</TableCell>
                      <TableCell className="num text-right font-medium">{row.weightedDaysToPay.toLocaleString('es-ES')} días</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </Section>
    </ReportShell>
  )
}
