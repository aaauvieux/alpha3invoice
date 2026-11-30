import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { CreditCard } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Amount, DataTable, SummaryGrid } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { formatCurrency } from '@/lib/format'
import { todayInMadrid } from '@/lib/dates'
import { getActiveTenant } from '@/lib/tenant'
import { expensesByCategory, monthlyExpenses, topSuppliers } from '@/features/reports/expense-aggregate'
import { getExpenseFacts } from '@/features/reports/expense-queries'
import { parseReportFilters } from '@/features/reports/filters'
import { ReportFilterBar, yearOptions } from '@/features/reports/components/report-filters'
import { HorizontalBars, MonthlyBars } from '@/features/reports/components/expense-charts'
import { ReportShell, ReportSkeleton, Section } from '@/features/reports/components/report-shell'
import { sumMoney } from '@/features/reports/money'

export const metadata = { title: 'Gastos · Informes · Alpha3Invoice' }

type SearchParams = Promise<Record<string, string | undefined>>

export default function InformeGastosPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ReportSkeleton />}>
      <InformeGastos searchParams={searchParams} />
    </Suspense>
  )
}

const DESCRIPTION = 'Gastos confirmados por categoría, proveedor y mes. Solo gastos confirmados.'

async function InformeGastos({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const todayYmd = todayInMadrid()
  const filters = parseReportFilters(await searchParams, { todayYmd, legacyByDefault: false })
  const years = yearOptions(filters.year, todayYmd)

  if (!filters.range) {
    return (
      <ReportShell title="Gastos" description={DESCRIPTION}>
        <ReportFilterBar basePath="/informes/gastos" filters={filters} years={years} showCompare={false} />
        {filters.error ? <Alert tone="error">{filters.error}</Alert> : null}
      </ReportShell>
    )
  }

  const facts = await getExpenseFacts(active.tenant.id, filters.range)
  if (facts.length === 0) {
    return (
      <ReportShell title="Gastos" description={DESCRIPTION}>
        <ReportFilterBar basePath="/informes/gastos" filters={filters} years={years} showCompare={false} />
        <EmptyState icon={CreditCard} title="No hay gastos confirmados en este periodo" description="Cuando confirmes gastos, verás aquí el desglose por categoría, proveedor y mes." />
      </ReportShell>
    )
  }

  const total = sumMoney(facts.map((f) => f.total))
  const deductibleVat = sumMoney(facts.filter((f) => f.deductible).map((f) => f.vat))
  const byCategory = expensesByCategory(facts)
  const suppliers = topSuppliers(facts, 10)
  const monthly = monthlyExpenses(facts, filters.range.months)

  return (
    <ReportShell title="Gastos" description={DESCRIPTION}>
      <ReportFilterBar basePath="/informes/gastos" filters={filters} years={years} showCompare={false} />
      <p className="text-sm text-muted-foreground">
        Periodo: <span className="font-medium text-foreground">{filters.range.label}</span>
      </p>

      <SummaryGrid
        items={[
          { label: 'Total de gastos', value: formatCurrency(total) },
          { label: 'Facturas', value: String(facts.length) },
          { label: 'IVA soportado deducible', value: formatCurrency(deductibleVat) },
        ]}
      />

      <Section title="Por categoría">
        <HorizontalBars data={byCategory} label="Gastos por categoría" />
        <DataTable
          caption="Gastos por categoría"
          columns={[
            { key: 'count', header: 'Facturas', align: 'right', hideOnMobile: true },
            { key: 'total', header: 'Importe', align: 'right' },
          ]}
          rows={byCategory.map((row) => ({
            id: row.name,
            primary: row.name,
            cells: { count: String(row.count), total: <Amount value={row.total} /> },
            mobile: { meta: `${row.count} facturas`, amount: <Amount value={row.total} /> },
          }))}
          empty={null}
        />
      </Section>

      <Section title="Proveedores principales" note="Los diez que más importe suman en el periodo.">
        <DataTable
          caption="Principales proveedores"
          columns={[
            { key: 'count', header: 'Facturas', align: 'right', hideOnMobile: true },
            { key: 'total', header: 'Importe', align: 'right' },
          ]}
          rows={suppliers.map((row) => ({
            id: row.name,
            primary: row.name,
            cells: { count: String(row.count), total: <Amount value={row.total} /> },
            mobile: { meta: `${row.count} facturas`, amount: <Amount value={row.total} /> },
          }))}
          empty={null}
        />
      </Section>

      <Section title="Evolución mensual">
        <MonthlyBars data={monthly} />
      </Section>

      <p className="text-sm text-muted-foreground">
        ¿Necesitas el detalle por factura y tipo de IVA? Consulta el <Link href={`/informes/gastos/libro?${new URLSearchParams({ periodo: filters.periodo, year: String(filters.year) })}`} className="font-medium text-foreground underline-offset-4 hover:underline">libro de facturas recibidas</Link>.
      </p>
    </ReportShell>
  )
}
