import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Download, FileText, Receipt } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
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
  const [vat, sales] = await Promise.all([getVatFacts(tenantId, scope), getSalesFacts(tenantId, scope)])
  const summary = vatSummary(vat)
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
        <Card className="gap-0 overflow-hidden p-0">
          {summary.rows.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">No hay facturas en este trimestre.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col">Tipo IVA</TableHead>
                    <TableHead scope="col" className="text-right">Base imponible</TableHead>
                    <TableHead scope="col" className="text-right">Cuota IVA</TableHead>
                    <TableHead scope="col" className="text-right">Tipo recargo</TableHead>
                    <TableHead scope="col" className="text-right">Cuota recargo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {summary.rows.map((row) => (
                    <TableRow key={`${row.vatRate}-${row.surchargeRate}-${row.estimated}`}>
                      <TableCell className="num font-medium">
                        {row.vatRate.toLocaleString('es-ES')} %
                        {row.estimated ? (
                          <span
                            className="ml-2 cursor-help text-amber-700 dark:text-amber-300"
                            title="Tipo estimado (factura histórica sin desglose)"
                          >
                            †<span className="sr-only"> Tipo estimado (factura histórica sin desglose)</span>
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="num text-right">{formatCurrency(row.base)}</TableCell>
                      <TableCell className="num text-right">{formatCurrency(row.vat)}</TableCell>
                      <TableCell className="num text-right">{row.surchargeRate.toLocaleString('es-ES')} %</TableCell>
                      <TableCell className="num text-right">{formatCurrency(row.surcharge)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell className="font-semibold">Total</TableCell>
                    <TableCell className="num text-right font-semibold">{formatCurrency(summary.totals.base)}</TableCell>
                    <TableCell className="num text-right font-semibold">{formatCurrency(summary.totals.vat)}</TableCell>
                    <TableCell />
                    <TableCell className="num text-right font-semibold">{formatCurrency(summary.totals.surcharge)}</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          )}
        </Card>
        {hasEstimated ? (
          <p className="text-xs text-muted-foreground">
            † Tipo estimado a partir de los totales de facturas históricas que no tienen desglose por tipo.
          </p>
        ) : null}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Retenciones IRPF practicadas por tus clientes" note="Para el modelo 130.">
          <Card className="gap-0 overflow-hidden p-0">
            {irpf.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">No te han practicado retenciones en este trimestre.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead scope="col">Cliente</TableHead>
                      <TableHead scope="col" className="text-right">Facturas</TableHead>
                      <TableHead scope="col" className="text-right">Retenido</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {irpf.map((row) => (
                      <TableRow key={row.key || 'final'}>
                        <TableCell className="font-medium">{row.name}</TableCell>
                        <TableCell className="num text-right">{row.count}</TableCell>
                        <TableCell className="num text-right">{formatCurrency(row.irpf)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell className="font-semibold">Total del trimestre</TableCell>
                      <TableCell />
                      <TableCell className="num text-right font-semibold">{formatCurrency(irpfTotal)}</TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            )}
          </Card>
        </Section>

        <Section title="IVA soportado">
          <Card className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
            <Receipt className="size-6 text-muted-foreground" aria-hidden />
            <p className="text-sm font-medium text-foreground">Disponible cuando se active el módulo de Gastos</p>
            <p className="max-w-sm text-xs text-muted-foreground">Aquí aparecerá el IVA de tus compras para calcular la liquidación.</p>
          </Card>
        </Section>
      </div>

      <Section title="Libro registro de facturas expedidas" note="Una fila por documento y tipo de IVA. La retención IRPF aparece sólo en la primera fila de cada documento.">
        <Card className="gap-0 overflow-hidden p-0">
          {book.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">No hay facturas en este trimestre.</p>
          ) : (
            <div className="max-h-[32rem] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col">Fecha exp.</TableHead>
                    <TableHead scope="col">Fecha oper.</TableHead>
                    <TableHead scope="col">Número</TableHead>
                    <TableHead scope="col">Tipo</TableHead>
                    <TableHead scope="col">NIF</TableHead>
                    <TableHead scope="col">Destinatario</TableHead>
                    <TableHead scope="col" className="text-right">Base</TableHead>
                    <TableHead scope="col" className="text-right">IVA</TableHead>
                    <TableHead scope="col" className="text-right">Recargo</TableHead>
                    <TableHead scope="col" className="text-right">IRPF</TableHead>
                    <TableHead scope="col" className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {book.map((row, index) => (
                    <TableRow key={`${row.documentId}-${index}`}>
                      <TableCell className="num text-muted-foreground">{formatDateOnly(row.issueDate, 'short')}</TableCell>
                      <TableCell className="num text-muted-foreground">{formatDateOnly(row.operationDate, 'short')}</TableCell>
                      <TableCell className="num font-medium">{row.fullNumber}</TableCell>
                      <TableCell>{row.type}</TableCell>
                      <TableCell className="num text-muted-foreground">{row.customerNif || '—'}</TableCell>
                      <TableCell className="max-w-48 truncate">{row.customerName}</TableCell>
                      <TableCell className="num text-right">{formatCurrency(row.base)}</TableCell>
                      <TableCell className="num text-right">{formatCurrency(row.vat)}</TableCell>
                      <TableCell className="num text-right">{formatCurrency(row.surcharge)}</TableCell>
                      <TableCell className="num text-right">{formatCurrency(row.irpf)}</TableCell>
                      <TableCell className="num text-right font-medium">{formatCurrency(row.total)}</TableCell>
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
