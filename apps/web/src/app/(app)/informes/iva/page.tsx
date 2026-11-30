import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Download, FileText } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Amount, DataTable, SummaryGrid } from '@/components/data-table'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly, todayInMadrid } from '@/lib/dates'
import { getActiveTenant } from '@/lib/tenant'
import { irpfByCustomer, vatBook, vatSummary } from '@/features/reports/aggregate'
import { sumMoney } from '@/features/reports/money'
import { filtersQuery, ivaFilters } from '@/features/reports/filters'
import { VAT_DISCLAIMER } from '@/features/reports/vat-report'
import { ReportFilterBar, yearOptions } from '@/features/reports/components/report-filters'
import { PrintButton } from '@/features/reports/components/print-button'
import { ReportShell, ReportSkeleton, Section } from '@/features/reports/components/report-shell'
import { getSalesFacts, getVatFacts } from '@/features/reports/queries'
import { getInputVatFacts } from '@/features/reports/expense-queries'
import { inputVatByRate, inputVatTotal, vatPosition } from '@/features/reports/input-vat'
import { REPORT_PERIODS, type ReportPeriod } from '@/features/reports/range'

export const metadata = { title: 'IVA trimestral · Informes · Alpha3Invoice' }

type SearchParams = Promise<Record<string, string | undefined>>

export default function IvaPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ReportSkeleton />}>
      <Iva searchParams={searchParams} />
    </Suspense>
  )
}

const QUARTERS = REPORT_PERIODS.filter((p): p is ReportPeriod => /^q[1-4]$/.test(p))
const DESCRIPTION = 'IVA repercutido por tipo, retenciones de tus clientes y libro registro de facturas expedidas.'

async function Iva({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const todayYmd = todayInMadrid()
  const filters = ivaFilters(await searchParams, todayYmd)
  const years = yearOptions(filters.year, todayYmd)

  if (!filters.range) {
    return (
      <ReportShell title="IVA trimestral" description={DESCRIPTION}>
        <ReportFilterBar basePath="/informes/iva" filters={filters} years={years} showCompare={false} periods={QUARTERS} />
      </ReportShell>
    )
  }

  const tenantId = active.tenant.id
  const scope = { range: filters.range, includeLegacy: filters.includeLegacy }
  const [vat, sales, inputFacts] = await Promise.all([getVatFacts(tenantId, scope), getSalesFacts(tenantId, scope), getInputVatFacts(tenantId, filters.range)])
  const summary = vatSummary(vat)
  const inputByRate = inputVatByRate(inputFacts)
  const soportado = inputVatTotal(inputFacts)
  const position = vatPosition(summary.totals.vat, soportado)
  const irpf = irpfByCustomer(sales)
  const irpfTotal = sumMoney(irpf.map((row) => row.irpf))
  const book = vatBook(vat, sales)
  const query = filtersQuery(filters)
  const hasEstimated = summary.rows.some((row) => row.estimated)

  return (
    <ReportShell title="IVA trimestral" description={DESCRIPTION}>
      <ReportFilterBar
        basePath="/informes/iva"
        filters={filters}
        years={years}
        showCompare={false}
        periods={QUARTERS}
        actions={
          <>
            <a
              href={`/informes/iva/pdf?${query}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3.5 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              <FileText className="size-4" aria-hidden />
              PDF del resumen
            </a>
            <a
              href={`/informes/iva/libro/csv?${query}`}
              className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3.5 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              <Download className="size-4" aria-hidden />
              Libro registro CSV
            </a>
            <PrintButton />
          </>
        }
      />

      <Alert tone="info">{VAT_DISCLAIMER}</Alert>

      <p className="text-sm text-muted-foreground">
        Trimestre: <span className="font-medium text-foreground">{filters.range.label}</span>
      </p>

      <Section
        title="IVA repercutido"
        note="Agrupado por tipo de IVA y de recargo de equivalencia. Las rectificativas restan."
      >
        <DataTable
          caption="IVA repercutido por tipo"
          columns={[
            { key: 'rate', header: 'Tipo IVA' },
            { key: 'base', header: 'Base imponible', align: 'right' },
            { key: 'vat', header: 'Cuota IVA', align: 'right' },
            { key: 'surchargeRate', header: 'Tipo recargo', align: 'right', hideOnMobile: true },
            { key: 'surcharge', header: 'Cuota recargo', align: 'right', hideOnMobile: true },
          ]}
          rows={summary.rows.map((row) => ({
            id: `${row.vatRate}-${row.surchargeRate}-${row.estimated}`,
            primary: (
              <span className="inline-flex items-center gap-1">
                {row.vatRate.toLocaleString('es-ES')} %
                {row.estimated ? (
                  <span className="cursor-help text-amber-700 dark:text-amber-300" title="Tipo estimado (factura histórica sin desglose)">
                    †<span className="sr-only"> Tipo estimado (factura histórica sin desglose)</span>
                  </span>
                ) : null}
              </span>
            ),
            cells: {
              base: <Amount value={row.base} />,
              vat: <Amount value={row.vat} />,
              surchargeRate: `${row.surchargeRate.toLocaleString('es-ES')} %`,
              surcharge: <Amount value={row.surcharge} />,
            },
            mobile: { meta: row.estimated ? 'Tipo estimado' : undefined, subtitle: `Base ${formatCurrency(row.base)}`, amount: <Amount value={row.vat} /> },
          }))}
          summary={
            <SummaryGrid
              items={[
                { label: 'Base imponible', value: formatCurrency(summary.totals.base) },
                { label: 'Cuota IVA', value: formatCurrency(summary.totals.vat) },
                { label: 'Cuota recargo', value: formatCurrency(summary.totals.surcharge) },
              ]}
            />
          }
          empty={<p className="p-6 text-center text-sm text-muted-foreground">No hay facturas en este trimestre.</p>}
        />
        {hasEstimated ? (
          <p className="text-xs text-muted-foreground">
            † Tipo estimado a partir de los totales de facturas históricas que no tienen desglose por tipo.
          </p>
        ) : null}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Retenciones IRPF practicadas por tus clientes" note="Para el modelo 130.">
          <DataTable
            caption="Retenciones IRPF por cliente"
            columns={[
              { key: 'name', header: 'Cliente' },
              { key: 'count', header: 'Facturas', align: 'right', hideOnMobile: true },
              { key: 'irpf', header: 'Retenido', align: 'right' },
            ]}
            rows={irpf.map((row) => ({
              id: row.key || 'final',
              primary: row.name,
              cells: { count: String(row.count), irpf: <Amount value={row.irpf} /> },
              mobile: { meta: `${row.count} facturas`, amount: <Amount value={row.irpf} /> },
            }))}
            summary={<SummaryGrid items={[{ label: 'Total del trimestre', value: formatCurrency(irpfTotal) }]} />}
            empty={<p className="p-6 text-center text-sm text-muted-foreground">No te han practicado retenciones en este trimestre.</p>}
          />
        </Section>

        <Section title="IVA soportado" note="Gastos confirmados con IVA deducible del trimestre.">
          <DataTable
            caption="IVA soportado deducible por tipo"
            columns={[
              { key: 'rate', header: 'Tipo IVA' },
              { key: 'base', header: 'Base', align: 'right' },
              { key: 'vat', header: 'Cuota IVA', align: 'right' },
            ]}
            rows={inputByRate.map((row) => ({
              id: String(row.rate),
              primary: `${row.rate.toLocaleString('es-ES')} %`,
              cells: { base: <Amount value={row.base} />, vat: <Amount value={row.vat} /> },
              mobile: { subtitle: `Base ${formatCurrency(row.base)}`, amount: <Amount value={row.vat} /> },
            }))}
            summary={
              <SummaryGrid
                items={[
                  { label: 'IVA repercutido', value: formatCurrency(summary.totals.vat) },
                  { label: 'IVA soportado', value: formatCurrency(soportado) },
                  {
                    label: position.direction === 'compensar' ? 'A compensar' : position.direction === 'ingresar' ? 'A ingresar' : 'Resultado',
                    value: position.direction === 'cero' ? formatCurrency(0) : formatCurrency(position.amount),
                  },
                ]}
              />
            }
            empty={<p className="p-6 text-center text-sm text-muted-foreground">No hay gastos con IVA deducible en este trimestre.</p>}
          />
          <p className="text-xs text-muted-foreground">
            Repercutido menos soportado deducible. Si el resultado es “a compensar”, se resta en el periodo siguiente.
          </p>
        </Section>
      </div>

      <Section title="Libro registro de facturas expedidas" note="Una fila por documento y tipo de IVA. La retención IRPF aparece sólo en la primera fila de cada documento.">
      <DataTable
        caption="Libro registro de facturas expedidas"
        columns={[
          { key: 'fullNumber', header: 'Número' },
          { key: 'issueDate', header: 'Fecha exp.' },
          { key: 'operationDate', header: 'Fecha oper.', hideOnMobile: true },
          { key: 'type', header: 'Tipo', hideOnMobile: true },
          { key: 'customer', header: 'Destinatario' },
          { key: 'base', header: 'Base', align: 'right', hideOnMobile: true },
          { key: 'vat', header: 'IVA', align: 'right', hideOnMobile: true },
          { key: 'surcharge', header: 'Recargo', align: 'right', hideOnMobile: true },
          { key: 'irpf', header: 'IRPF', align: 'right', hideOnMobile: true },
          { key: 'total', header: 'Total', align: 'right' },
        ]}
        rows={book.map((row, index) => ({
          id: `${row.documentId}-${index}`,
          href: `/facturas/${row.documentId}`,
          primary: row.fullNumber,
          cells: {
            issueDate: formatDateOnly(row.issueDate, 'short'),
            operationDate: formatDateOnly(row.operationDate, 'short'),
            type: row.type,
            customer: row.customerName,
            base: <Amount value={row.base} />,
            vat: <Amount value={row.vat} />,
            surcharge: <Amount value={row.surcharge} />,
            irpf: <Amount value={row.irpf} />,
            total: <Amount value={row.total} />,
          },
          mobile: { subtitle: row.customerName, meta: formatDateOnly(row.issueDate, 'short'), amount: <Amount value={row.total} /> },
        }))}
        summary={
          <SummaryGrid
            items={[
              { label: 'Base', value: formatCurrency(sumMoney(book.map((r) => r.base))) },
              { label: 'IVA', value: formatCurrency(sumMoney(book.map((r) => r.vat))) },
              { label: 'IRPF', value: formatCurrency(sumMoney(book.map((r) => r.irpf))) },
              { label: 'Total', value: formatCurrency(sumMoney(book.map((r) => r.total))) },
            ]}
          />
        }
        empty={<p className="p-6 text-center text-sm text-muted-foreground">No hay facturas en este trimestre.</p>}
      />
      </Section>
    </ReportShell>
  )
}
