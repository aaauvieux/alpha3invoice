import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Download } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Amount, DataTable, SummaryGrid } from '@/components/data-table'
import { formatCurrency } from '@/lib/format'
import { todayInMadrid } from '@/lib/dates'
import { getActiveTenant } from '@/lib/tenant'
import {
  averageTicket,
  byCustomer,
  byProduct,
  groupSales,
  monthLabel,
  monthSeries,
  splitByType,
  sumSales,
  tableGranularity,
  type Totals,
} from '@/features/reports/aggregate'
import { changeOf, sumMoney } from '@/features/reports/money'
import { filtersQuery, parseReportFilters } from '@/features/reports/filters'
import { ReportFilterBar, yearOptions } from '@/features/reports/components/report-filters'
import { KpiCard } from '@/features/reports/components/kpi-card'
import { PrintButton } from '@/features/reports/components/print-button'
import { RankingChart, SalesChart } from '@/features/reports/components/report-charts'
import { ReportShell, ReportSkeleton, Section } from '@/features/reports/components/report-shell'
import { getProductFacts, getSalesFacts } from '@/features/reports/queries'

export const metadata = { title: 'Facturación · Informes · Alpha3Invoice' }

type SearchParams = Promise<Record<string, string | undefined>>

export default function FacturacionPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ReportSkeleton />}>
      <Facturacion searchParams={searchParams} />
    </Suspense>
  )
}

const DESCRIPTION = 'Ventas netas por periodo, tipo de factura, cliente y producto. Las rectificativas restan.'

async function Facturacion({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const todayYmd = todayInMadrid()
  const filters = parseReportFilters(await searchParams, { todayYmd, legacyByDefault: true })
  const years = yearOptions(filters.year, todayYmd)

  if (!filters.range) {
    return (
      <ReportShell title="Facturación" description={DESCRIPTION}>
        <ReportFilterBar basePath="/informes/facturacion" filters={filters} years={years} showCompare />
      </ReportShell>
    )
  }

  const tenantId = active.tenant.id
  const scope = { range: filters.range, includeLegacy: filters.includeLegacy }
  const [sales, products, previousSales] = await Promise.all([
    getSalesFacts(tenantId, scope),
    getProductFacts(tenantId, scope),
    filters.previous ? getSalesFacts(tenantId, { range: filters.previous, includeLegacy: filters.includeLegacy }) : Promise.resolve(null),
  ])

  const totals = sumSales(sales)
  const previous: Totals | null = previousSales ? sumSales(previousSales) : null
  const ticket = averageTicket(sales)
  const previousTicket = previousSales ? averageTicket(previousSales) : null
  const change = (value: number, base: number | undefined) => (previous && base !== undefined ? changeOf(value, base) : undefined)

  const months = filters.range.months
  const current = monthSeries(sales, months)
  const prior = filters.previous && previousSales ? monthSeries(previousSales, filters.previous.months) : null
  const chartData = current.map((point, index) => ({
    label: monthLabel(point.month),
    total: point.total,
    previous: prior?.[index]?.total,
  }))

  const granularity = tableGranularity(months.length)
  const periods = groupSales(sales, granularity)
  const split = splitByType(sales)
  const customers = byCustomer(sales)
  const topCustomers = customers.slice(0, 10).map((row) => ({ name: row.name, total: row.total }))
  const productRows = byProduct(products)
  const hasData = sales.length > 0

  const query = filtersQuery(filters)

  return (
    <ReportShell title="Facturación" description={DESCRIPTION}>
      <ReportFilterBar
        basePath="/informes/facturacion"
        filters={filters}
        years={years}
        showCompare
        actions={
          <>
            <a
              href={`/informes/facturacion/csv?${query}`}
              className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3.5 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              <Download className="size-4" aria-hidden />
              Exportar CSV
            </a>
            <PrintButton />
          </>
        }
      />

      <p className="text-sm text-muted-foreground print:block">
        Periodo: <span className="font-medium text-foreground">{filters.range.label}</span>
      </p>

      <section aria-label="Indicadores" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <KpiCard label="Base imponible neta" value={formatCurrency(totals.base)} change={change(totals.base, previous?.base)} />
        <KpiCard label="IVA repercutido" value={formatCurrency(totals.vat)} change={change(totals.vat, previous?.vat)} />
        <KpiCard label="Retenciones IRPF" value={formatCurrency(totals.irpf)} change={change(totals.irpf, previous?.irpf)} />
        <KpiCard label="Total facturado" value={formatCurrency(totals.total)} change={change(totals.total, previous?.total)} />
        <KpiCard label="Nº facturas" value={String(totals.invoices)} change={change(totals.invoices, previous?.invoices)} hint={`${totals.rectifications} rectificativas`} />
        <KpiCard label="Ticket medio" value={formatCurrency(ticket)} change={previousTicket === null ? undefined : changeOf(ticket, previousTicket)} />
      </section>

      {hasData ? (
        <Card className="p-5">
          <h2 className="mb-4 text-sm font-semibold text-foreground">Base imponible por mes</h2>
          <SalesChart data={chartData} compare={prior !== null} />
        </Card>
      ) : (
        <Card className="p-8 text-center text-sm text-muted-foreground">No hay facturas emitidas en este periodo.</Card>
      )}

      <Section title={granularity === 'month' ? 'Por mes' : 'Por trimestre'}>
        <TotalsTable rows={periods.map((row) => ({ key: row.key, label: row.label, totals: row }))} firstHeader="Periodo" />
      </Section>

      <Section title="Por tipo de factura" note="Completas (F1), simplificadas (F2) y rectificativas.">
        <TotalsTable
          rows={[
            { key: 'completas', label: 'Completas (F1)', totals: split.completas },
            { key: 'simplificadas', label: 'Simplificadas (F2)', totals: split.simplificadas },
            { key: 'rectificativas', label: 'Rectificativas', totals: split.rectificativas },
          ]}
          firstHeader="Tipo"
        />
      </Section>

      <Section title="Por cliente" note="Facturas sin cliente identificado se agrupan como Cliente final.">
        {topCustomers.length > 0 ? (
          <Card className="p-5">
            <h3 className="mb-4 text-sm font-semibold text-foreground">Top 10</h3>
            <RankingChart data={topCustomers} />
          </Card>
        ) : null}
        <DataTable
          caption="Facturación por cliente"
          columns={[
            { key: 'name', header: 'Cliente' },
            { key: 'nif', header: 'NIF', hideOnMobile: true },
            { key: 'count', header: 'Nº documentos', align: 'right' },
            { key: 'total', header: 'Total', align: 'right' },
            { key: 'share', header: '% del total', align: 'right', hideOnMobile: true },
          ]}
          rows={customers.map((row) => ({
            id: row.key || 'final',
            href: row.key ? `/clientes/${row.key}?tab=cuenta` : undefined,
            primary: row.name,
            cells: {
              nif: row.nif ?? '—',
              count: String(row.count),
              total: <Amount value={row.total} />,
              share: `${(row.share * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`,
            },
            mobile: { subtitle: row.nif ?? undefined, meta: `${row.count} documentos`, amount: <Amount value={row.total} /> },
          }))}
          summary={<SummaryGrid items={[{ label: 'Total facturado', value: formatCurrency(sumMoney(customers.map((c) => c.total))) }]} />}
          empty={<p className="p-6 text-center text-sm text-muted-foreground">No hay facturas en este periodo.</p>}
        />
      </Section>

      <Section title="Por producto o concepto" note="Base de cada línea, antes del descuento general de la cabecera.">
        <DataTable
          caption="Facturación por producto o concepto"
          columns={[
            { key: 'name', header: 'Producto o concepto' },
            { key: 'quantity', header: 'Cantidad', align: 'right' },
            { key: 'base', header: 'Base', align: 'right' },
          ]}
          rows={productRows.map((row) => ({
            id: row.key,
            primary: row.name,
            cells: { quantity: row.quantity.toLocaleString('es-ES'), base: <Amount value={row.base} /> },
            mobile: { meta: `Cantidad ${row.quantity.toLocaleString('es-ES')}`, amount: <Amount value={row.base} /> },
          }))}
          empty={<p className="p-6 text-center text-sm text-muted-foreground">No hay líneas de producto en este periodo.</p>}
        />
      </Section>
    </ReportShell>
  )
}

function TotalsTable({ rows, firstHeader }: { rows: { key: string; label: string; totals: Totals }[]; firstHeader: string }) {
  const sum = (pick: (t: Totals) => number) => sumMoney(rows.map((row) => pick(row.totals)))
  return (
    <DataTable
      caption={`Totales por ${firstHeader.toLowerCase()}`}
      columns={[
        { key: 'label', header: firstHeader },
        { key: 'invoices', header: 'Facturas', align: 'right' },
        { key: 'rectifications', header: 'Rectificativas', align: 'right', hideOnMobile: true },
        { key: 'base', header: 'Base', align: 'right' },
        { key: 'vat', header: 'IVA', align: 'right', hideOnMobile: true },
        { key: 'surcharge', header: 'Recargo', align: 'right', hideOnMobile: true },
        { key: 'irpf', header: 'IRPF', align: 'right', hideOnMobile: true },
        { key: 'total', header: 'Total', align: 'right' },
      ]}
      rows={rows.map((row) => ({
        id: row.key,
        primary: row.label,
        cells: {
          invoices: String(row.totals.invoices),
          rectifications: String(row.totals.rectifications),
          base: <Amount value={row.totals.base} />,
          vat: <Amount value={row.totals.vat} />,
          surcharge: <Amount value={row.totals.surcharge} />,
          irpf: <Amount value={row.totals.irpf} />,
          total: <Amount value={row.totals.total} />,
        },
        mobile: { meta: `${row.totals.invoices} facturas`, subtitle: `Base ${formatCurrency(row.totals.base)}`, amount: <Amount value={row.totals.total} /> },
      }))}
      summary={
        <SummaryGrid
          items={[
            { label: 'Base', value: formatCurrency(sum((t) => t.base)) },
            { label: 'IVA', value: formatCurrency(sum((t) => t.vat)) },
            { label: 'IRPF', value: formatCurrency(sum((t) => t.irpf)) },
            { label: 'Total', value: formatCurrency(sum((t) => t.total)) },
          ]}
        />
      }
      empty={<p className="p-6 text-center text-sm text-muted-foreground">No hay datos en este periodo.</p>}
    />
  )
}
