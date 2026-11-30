import { Suspense, type ReactNode } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CircleDollarSign, Clock, FileText, Plus, Receipt, Users } from 'lucide-react'
import { CircuitPattern } from '@/components/brand/circuit-pattern'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { customerLabel } from '@/features/documents/simplified'
import { documentHref } from '@/features/documents/kinds'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { RevenueChart } from '@/features/dashboard/components/revenue-chart'
import { changeRatio } from '@/features/dashboard/math'
import { getDashboardData, type DashboardData } from '@/features/dashboard/queries'
import { getExpenseMonthKpi } from '@/features/expenses/month-kpi'
import { getPayablesKpi } from '@/features/supplier-payments/payables-kpi'
import { StatusBadge } from '@/features/documents/components/status-badge'
import { PaymentBadge } from '@/features/payments/components/payment-badge'
import { AgingBar } from '@/features/statements/components/aging-bar'
import { overdueOf } from '@/features/statements/aging'
import { paymentStatusBadge } from '@/features/payments/status'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly, todayInMadrid } from '@/lib/dates'
import { getActiveTenant } from '@/lib/tenant'
import { cn } from '@/lib/utils'

export const metadata = { title: 'Inicio · Alpha3Invoice' }

export default function DashboardPage() {
  return (
    <Suspense fallback={null}>
      <Dashboard />
    </Suspense>
  )
}

const percent = new Intl.NumberFormat('es-ES', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })
const count = new Intl.NumberFormat('es-ES')

// Saludo según la hora en Madrid (no la del servidor).
function greetingFor(now: Date): string {
  const hour = Number(new Intl.DateTimeFormat('es-ES', { hour: 'numeric', hour12: false, timeZone: 'Europe/Madrid' }).format(now))
  if (hour < 13) return 'Buenos días'
  if (hour < 21) return 'Buenas tardes'
  return 'Buenas noches'
}

// Variación frente al mes anterior. Sin base previa no hay porcentaje que mostrar.
function trendOf(current: number, previous: number): { up: boolean | null; text: string } {
  const change = changeRatio(current, previous)
  if (change === null) {
    return { up: null, text: current > 0 ? 'Sin base en el mes anterior' : 'Sin facturas el mes anterior' }
  }
  return { up: change >= 0, text: `${percent.format(change)} frente al mes anterior` }
}

async function Dashboard() {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')

  const now = new Date()
  const todayYmd = todayInMadrid(now)
  const [data, expenses, payables] = await Promise.all([
    getDashboardData(active.tenant.id, todayYmd),
    getExpenseMonthKpi(active.tenant.id, todayYmd),
    getPayablesKpi(active.tenant.id, todayYmd),
  ])
  const monthLabel = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' }).format(now)
  const hasAnyInvoice = data.series.some((point) => point.total > 0) || data.recent.length > 0

  const ticket = (value: { total: number; count: number }) => (value.count > 0 ? value.total / value.count : 0)
  const billedTrend = trendOf(data.thisMonth.total, data.previousMonth.total)
  const countTrend = trendOf(data.thisMonth.count, data.previousMonth.count)
  const ticketTrend = trendOf(ticket(data.thisMonth), ticket(data.previousMonth))
  const expensesTrend = trendOf(expenses.thisMonth.total, expenses.previousMonth.total)

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Hero companyName={active.tenant.legal_name} greeting={greetingFor(now)} monthLabel={monthLabel} />

      <section aria-label="Indicadores clave" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Facturado este mes"
          value={formatCurrency(data.thisMonth.total)}
          icon={CircleDollarSign}
          trend={billedTrend}
        />
        <KpiCard
          label="Pendiente de cobro"
          value={formatCurrency(data.pending)}
          icon={Clock}
          tone="amber"
          hint="Saldo de facturas emitidas sin cobrar"
        />
        <KpiCard
          label="Vencido"
          value={formatCurrency(data.overdue)}
          icon={AlertTriangle}
          tone="red"
          hint={data.overdue > 0 ? 'Facturas con vencimiento pasado sin cobrar' : 'Nada vencido'}
        />
        <KpiCard
          label="Facturas emitidas este mes"
          value={count.format(data.thisMonth.count)}
          icon={FileText}
          trend={countTrend}
        />
        <KpiCard label="Ticket medio" value={formatCurrency(ticket(data.thisMonth))} icon={Receipt} trend={ticketTrend} />
        <KpiCard
          label="Presupuestos abiertos"
          value={formatCurrency(data.openQuotes.total)}
          icon={FileText}
          hint={data.openQuotes.count === 1 ? "1 presupuesto pendiente de respuesta" : `${count.format(data.openQuotes.count)} presupuestos pendientes de respuesta`}
        />
        <KpiCard
          label="Gastos del mes"
          value={formatCurrency(expenses.thisMonth.total)}
          icon={Receipt}
          trend={expensesTrend}
          hint={
            <span className="flex flex-wrap items-center gap-2">
              <span>Solo gastos confirmados</span>
              {expenses.pending > 0 ? (
                <Link
                  href="/gastos?tab=pendientes"
                  className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900 hover:underline dark:bg-amber-400/15 dark:text-amber-200"
                >
                  {expenses.pending === 1 ? '1 pendiente de revisar' : `${count.format(expenses.pending)} pendientes de revisar`}
                </Link>
              ) : null}
            </span>
          }
        />
        <KpiCard
          label="Pendiente de pago"
          value={formatCurrency(payables.pending)}
          icon={Clock}
          tone={payables.overdueCount > 0 ? 'red' : 'amber'}
          hint={
            <span className="flex flex-wrap items-center gap-2">
              <span>{payables.count === 1 ? '1 factura con saldo' : `${count.format(payables.count)} facturas con saldo`}</span>
              {payables.overdueCount > 0 ? (
                <span className="rounded-full bg-red-50 px-2 py-0.5 font-medium text-red-800 dark:bg-red-400/15 dark:text-red-200">
                  {payables.overdueCount === 1 ? '1 vencida' : `${count.format(payables.overdueCount)} vencidas`}
                </span>
              ) : null}
              <Link href="/pagos/nuevo" className="font-medium text-foreground underline-offset-4 hover:underline">
                Registrar pago
              </Link>
            </span>
          }
        />
      </section>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Facturación últimos 12 meses</CardTitle>
            <CardDescription>Facturas emitidas por mes de expedición</CardDescription>
            <CardAction>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/informes">Ver informes</Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {hasAnyInvoice ? (
              <>
                <RevenueChart series={data.series} />
                <p className="sr-only">
                  {data.series.map((point) => `${point.month}: ${formatCurrency(point.total)}`).join('. ')}
                </p>
              </>
            ) : (
              <EmptyState
                icon={FileText}
                title="Todavía no hay facturas emitidas"
                description="Cuando emitas tu primera factura, verás aquí la facturación de los últimos 12 meses."
                cta={{ href: '/facturas/nueva', label: 'Crear factura' }}
              />
            )}
          </CardContent>
        </Card>

        <TopCustomers customers={data.topCustomers} year={todayYmd.slice(0, 4)} total={data.yearTotal} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Antigüedad de saldos</CardTitle>
            <CardDescription>
              {overdueOf(data.aging) > 0
                ? `${formatCurrency(overdueOf(data.aging))} vencido sin cobrar`
                : 'Nada vencido'}
            </CardDescription>
            <CardAction>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/informes/antiguedad">Ver informe</Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <AgingBar totals={data.aging} label="Saldo pendiente por tramo de antigüedad" />
          </CardContent>
        </Card>
      </div>

      <RecentInvoices invoices={data.recent} />
    </div>
  )
}

function Hero({ companyName, greeting, monthLabel }: { companyName: string; greeting: string; monthLabel: string }) {
  return (
    <section className="relative isolate overflow-hidden rounded-2xl bg-navy p-6 text-white sm:p-8">
      <div aria-hidden className="absolute inset-0 -z-10 bg-brand-glow" />
      <CircuitPattern className="pointer-events-none absolute inset-0 -z-10 text-white/[0.07]" />
      <div className="space-y-2">
        <p className="text-sm font-medium capitalize text-slate-300">{monthLabel}</p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {greeting}, {companyName}
        </h1>
        <p className="max-w-xl text-sm text-slate-300">Resumen de tu facturación y de los cobros pendientes.</p>
      </div>
    </section>
  )
}

type Trend = { up: boolean | null; text: string }

function KpiCard({
  label,
  value,
  icon: Icon,
  trend,
  hint,
  tone = 'brand',
}: {
  label: string
  value: string
  icon: typeof FileText
  trend?: Trend
  hint?: ReactNode
  tone?: 'brand' | 'amber' | 'red'
}) {
  const TrendIcon = trend?.up === false ? ArrowDownRight : ArrowUpRight
  return (
    <Card className="gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <span
          aria-hidden
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-lg text-white',
            tone === 'amber' ? 'bg-amber-400 text-navy' : tone === 'red' ? 'bg-red-600' : 'bg-brand-gradient'
          )}
        >
          <Icon className="size-4" />
        </span>
      </div>
      <p className="num text-3xl font-semibold tracking-tight text-foreground">{value}</p>
      {trend ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {trend.up === null ? null : (
            <TrendIcon
              aria-hidden
              className={cn('size-3.5 shrink-0', trend.up ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300')}
            />
          )}
          {trend.text}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </Card>
  )
}

function TopCustomers({ customers, year, total }: { customers: DashboardData['topCustomers']; year: string; total: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Top clientes del año</CardTitle>
        <CardDescription>Facturación emitida en {year}</CardDescription>
      </CardHeader>
      <CardContent>
        {customers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Sin clientes facturados este año"
            description="Los clientes aparecerán aquí según facturen."
            cta={{ href: '/clientes/nuevo', label: 'Nuevo cliente' }}
          />
        ) : (
          <ol className="divide-y divide-border">
            {customers.map((customer, index) => (
              <li key={customer.name} className="flex items-center gap-3 py-3">
                <span className="num w-5 text-xs text-muted-foreground">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{customer.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {count.format(customer.count)} {customer.count === 1 ? 'factura' : 'facturas'}
                  </p>
                </div>
                <p className="num text-sm font-medium">{formatCurrency(customer.total)}</p>
              </li>
            ))}
          </ol>
        )}
        {customers.length > 0 ? (
          <p className="mt-2 border-t border-border pt-3 text-xs text-muted-foreground">
            Total del año: <span className="num font-medium text-foreground">{formatCurrency(total)}</span>
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}

function RecentInvoices({ invoices }: { invoices: DashboardData['recent'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Últimas facturas</CardTitle>
        <CardDescription>Las cinco más recientes</CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/facturas">Ver todas</Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {invoices.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="Aún no has creado facturas"
            description="Crea un borrador, revísalo y emítelo cuando esté listo."
            cta={{ href: '/facturas/nueva', label: 'Nueva factura' }}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Número</TableHead>
                <TableHead scope="col">Cliente</TableHead>
                <TableHead scope="col">Fecha</TableHead>
                <TableHead scope="col" className="text-right">Importe</TableHead>
                <TableHead scope="col">Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((invoice) => (
                <TableRow key={invoice.id}>
                  <TableCell className="num">
                    <Link href={documentHref("invoice", invoice.id)} className="font-medium text-brand underline-offset-4 hover:underline">
                      {invoice.number}
                    </Link>
                    {invoice.simplified ? (
                      <Badge variant="outline" className="ml-2 align-middle font-medium">
                        Simplificada
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className={invoice.customer ? 'max-w-48 truncate' : 'max-w-48 truncate italic text-muted-foreground'}>
                    {customerLabel(invoice.customer)}
                  </TableCell>
                  <TableCell className="num text-muted-foreground">
                    {invoice.issueDate ? formatDateOnly(invoice.issueDate, 'short') : '—'}
                  </TableCell>
                  <TableCell className="num text-right">{formatCurrency(invoice.total)}</TableCell>
                  <TableCell>
                    {invoice.status === 'issued' && invoice.paymentStatus ? (
                      <PaymentBadge info={paymentStatusBadge(invoice.paymentStatus)} />
                    ) : (
                      <StatusBadge status={invoice.status} balance={invoice.balance} />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

function EmptyState({
  icon: Icon,
  title,
  description,
  cta,
}: {
  icon: typeof FileText
  title: string
  description: string
  cta: { href: string; label: string }
}) {
  return (
    <Empty className="border-border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon aria-hidden />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild size="sm">
          <Link href={cta.href}>
            <Plus data-icon="inline-start" aria-hidden />
            {cta.label}
          </Link>
        </Button>
      </EmptyContent>
    </Empty>
  )
}
