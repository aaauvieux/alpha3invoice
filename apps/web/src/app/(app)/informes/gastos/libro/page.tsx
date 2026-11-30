import { Suspense, type ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Download, FileText } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Amount, DataTable, SummaryGrid } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly, todayInMadrid } from '@/lib/dates'
import { getActiveTenant } from '@/lib/tenant'
import { buildBook } from '@/features/reports/expense-aggregate'
import { getExpenseFacts } from '@/features/reports/expense-queries'
import { parseReportFilters, filtersQuery } from '@/features/reports/filters'
import { ReportFilterBar, yearOptions } from '@/features/reports/components/report-filters'
import { PrintButton } from '@/features/reports/components/print-button'
import { ReportShell, ReportSkeleton, Section } from '@/features/reports/components/report-shell'

export const metadata = { title: 'Libro de facturas recibidas · Informes · Alpha3Invoice' }

type SearchParams = Promise<Record<string, string | undefined>>

export default function LibroGastosPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ReportSkeleton />}>
      <Libro searchParams={searchParams} />
    </Suspense>
  )
}

const DESCRIPTION = 'Facturas recibidas confirmadas, con la base por tipo de IVA. Solo gastos confirmados.'

async function Libro({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const todayYmd = todayInMadrid()
  const filters = parseReportFilters(await searchParams, { todayYmd, legacyByDefault: false })
  const years = yearOptions(filters.year, todayYmd)

  if (!filters.range) {
    return (
      <ReportShell title="Libro de facturas recibidas" description={DESCRIPTION}>
        <ReportFilterBar basePath="/informes/gastos/libro" filters={filters} years={years} showCompare={false} />
        {filters.error ? <Alert tone="error">{filters.error}</Alert> : null}
      </ReportShell>
    )
  }

  const facts = await getExpenseFacts(active.tenant.id, filters.range)
  const book = buildBook(facts)
  const query = filtersQuery(filters)

  return (
    <ReportShell title="Libro de facturas recibidas" description={DESCRIPTION}>
      <ReportFilterBar
        basePath="/informes/gastos/libro"
        filters={filters}
        years={years}
        showCompare={false}
        actions={
          <>
            <a
              href={`/informes/gastos/libro/csv?${query}`}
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
        Periodo: <span className="font-medium text-foreground">{filters.range.label}</span>
      </p>

      {book.rows.length === 0 ? (
        <EmptyState icon={FileText} title="No hay facturas recibidas en este periodo" description="Confirma gastos para que aparezcan en el libro." />
      ) : (
        <Section title="Facturas recibidas" note="Una fila por gasto. La base se reparte por tipo de IVA.">
          <DataTable
            caption="Libro de facturas recibidas"
            columns={[
              { key: 'date', header: 'Fecha' },
              { key: 'supplier', header: 'Proveedor' },
              { key: 'invoice', header: 'Nº factura', hideOnMobile: true },
              ...book.rates.map((rate) => ({ key: `rate-${rate}`, header: `Base ${rate} %`, align: 'right' as const, hideOnMobile: true })),
              { key: 'vat', header: 'Cuota IVA', align: 'right', hideOnMobile: true },
              { key: 'total', header: 'Total', align: 'right' },
            ]}
            rows={book.rows.map((row) => {
              const date = row.issueDate ? formatDateOnly(row.issueDate, 'short') : '—'
              const cells: Record<string, ReactNode> = {
                date,
                invoice: row.invoiceNumber ?? '—',
                vat: <Amount value={row.vat} />,
                total: <Amount value={row.total} />,
              }
              for (const rate of book.rates) cells[`rate-${rate}`] = <Amount value={row.baseByRate[String(rate)] ?? 0} />
              return {
                id: row.id,
                href: `/gastos/${row.id}`,
                primary: row.supplierName ?? 'Sin proveedor',
                cells,
                mobile: { subtitle: row.invoiceNumber ?? undefined, meta: date, amount: <Amount value={row.total} /> },
              }
            })}
            empty={null}
            summary={
              <SummaryGrid
                items={[
                  { label: 'Facturas', value: String(book.rows.length) },
                  { label: 'Cuota IVA', value: formatCurrency(book.totals.vat) },
                  { label: 'Total', value: formatCurrency(book.totals.total) },
                ]}
              />
            }
          />
        </Section>
      )}
    </ReportShell>
  )
}
