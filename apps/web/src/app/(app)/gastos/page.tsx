import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { CreditCard, Plus, Upload } from 'lucide-react'
import { DataTable, Amount, SummaryGrid } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { Pagination } from '@/components/pagination'
import { RowActions } from '@/components/row-actions'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DateField } from '@/components/ui/date-field'
import { Field } from '@/components/ui/field'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { ExpenseSourceTag, ExpenseStatusBadge } from '@/features/expenses/components/expense-status'
import { countPendingExpenses, listExpenseCategories, listExpenses, sumExpenses, type ExpenseListItem } from '@/features/expenses/queries'
import { PaymentBadge } from '@/features/payments/components/payment-badge'
import { paymentStatusBadge } from '@/features/payments/status'
import { expensePaymentStatuses } from '@/features/supplier-payments/queries'
import { EXPENSE_PAGE_SIZE, EXPENSE_TABS, expenseListHref, parseExpenseFilters, type ExpenseTab } from '@/features/expenses/search'
import { formatDateOnly } from '@/lib/dates'
import { formatCurrency } from '@/lib/format'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Gastos · Alpha3Invoice' }

type SearchParams = Promise<Partial<Record<'tab' | 'q' | 'categoria' | 'desde' | 'hasta' | 'page', string>>>

export default function GastosPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <GastosList searchParams={searchParams} />
    </Suspense>
  )
}

const TAB_LABEL: Record<ExpenseTab, string> = {
  pendientes: 'Pendientes de revisar',
  confirmados: 'Confirmados',
  todos: 'Todos',
}

async function GastosList({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const raw = await searchParams
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const filters = parseExpenseFilters(raw)
  const [{ items, total }, sums, pending, categories] = await Promise.all([
    listExpenses(tenantId, filters),
    sumExpenses(tenantId, filters),
    countPendingExpenses(tenantId),
    listExpenseCategories(tenantId),
  ])
  const payments = await expensePaymentStatuses(
    tenantId,
    items.map((item) => item.id)
  )
  const totalPages = Math.max(1, Math.ceil(total / EXPENSE_PAGE_SIZE))
  if (filters.page > totalPages) redirect(expenseListHref(filters, { page: totalPages }))

  const hasFilters = filters.q !== '' || filters.categoria !== 'todas' || filters.desde !== '' || filters.hasta !== ''

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ label: 'Compras' }, { label: 'Gastos' }]} />
        <PageHeader
          title="Gastos"
          description={`${pending === 1 ? '1 gasto pendiente de revisar' : `${pending} gastos pendientes de revisar`}`}
          actions={
            <>
              <Button variant="outline" asChild>
                <Link href="/gastos/nuevo">
                  <Plus data-icon="inline-start" aria-hidden />
                  Nuevo gasto manual
                </Link>
              </Button>
              <Button asChild>
                <Link href="/gastos/subir">
                  <Upload data-icon="inline-start" aria-hidden />
                  Subir facturas
                </Link>
              </Button>
            </>
          }
        />
      </div>

      <nav aria-label="Filtrar por estado" className="flex gap-1 overflow-x-auto rounded-lg border border-border bg-card p-1 text-sm">
        {EXPENSE_TABS.map((tab) => {
          const selected = tab === filters.tab
          return (
            <Link
              key={tab}
              href={expenseListHref(filters, { tab, page: 1 })}
              aria-current={selected ? 'true' : undefined}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 ${selected ? 'bg-brand font-medium text-white' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
            >
              {TAB_LABEL[tab]}
              {tab === 'pendientes' && pending > 0 ? <span className="num ml-2 rounded-full bg-amber-100 px-1.5 text-xs text-amber-900">{pending}</span> : null}
            </Link>
          )
        })}
      </nav>

      <Card className="space-y-4 p-4">
        <form method="get" className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_repeat(2,minmax(0,1fr))_auto] md:items-end">
          <input type="hidden" name="tab" value={filters.tab} />
          <Field id="q" name="q" label="Buscar" defaultValue={filters.q} placeholder="Proveedor o número de factura" autoComplete="off" />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="categoria" className="text-sm font-medium">
              Categoría
            </label>
            <select id="categoria" name="categoria" defaultValue={filters.categoria} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
              <option value="todas">Todas</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                  {category.active ? '' : ' (inactiva)'}
                </option>
              ))}
            </select>
          </div>
          <DateField id="desde" name="desde" label="Desde" defaultValue={filters.desde} />
          <DateField id="hasta" name="hasta" label="Hasta" defaultValue={filters.hasta} />
          <Button type="submit" variant="outline">
            Aplicar
          </Button>
        </form>
      </Card>

      {items.length === 0 ? (
        filters.tab === 'pendientes' && !hasFilters && pending === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No tienes gastos pendientes de revisar"
            description="Sube una factura para que la IA extraiga los datos, o registra un gasto a mano."
            action={
              <Link href="/gastos/subir" className="text-sm font-medium text-foreground underline-offset-4 hover:underline">
                Subir facturas
              </Link>
            }
          />
        ) : (
          <EmptyState icon={CreditCard} title="Sin resultados" description={hasFilters ? 'Prueba con otro filtro o búsqueda.' : `No hay gastos en "${TAB_LABEL[filters.tab]}".`} />
        )
      ) : (
        <div className="space-y-3">
          <ExpensesTable items={items} payments={payments} />
          <Card className="overflow-hidden p-0">
            <Pagination page={filters.page} pageSize={EXPENSE_PAGE_SIZE} total={total} hrefFor={(page) => expenseListHref(filters, { page })} />
          </Card>
          <SummaryGrid
            items={[
              { label: 'Gastos del filtro', value: String(sums.count) },
              { label: 'Importe total', value: formatCurrency(sums.total) },
            ]}
          />
        </div>
      )}
    </div>
  )
}

function ExpensesTable({ items, payments }: { items: ExpenseListItem[]; payments: Map<string, { paymentStatus: string | null }> }) {
  return (
    <DataTable
      caption="Listado de gastos"
      columns={[
        { key: 'date', header: 'Fecha' },
        { key: 'invoice', header: 'Nº factura', hideOnMobile: true },
        { key: 'category', header: 'Categoría', hideOnMobile: true },
        { key: 'total', header: 'Total', align: 'right' },
        { key: 'status', header: 'Estado' },
      ]}
      rows={items.map((expense) => {
        const date = expense.issue_date ? formatDateOnly(expense.issue_date, 'short') : '—'
        const paid = payments.get(expense.id)
        const status = (
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <ExpenseStatusBadge status={expense.status} />
            <ExpenseSourceTag source={expense.source} />
            {expense.status === 'confirmed' && paid ? <PaymentBadge info={paymentStatusBadge(paid.paymentStatus)} /> : null}
          </span>
        )
        return {
          id: expense.id,
          href: `/gastos/${expense.id}`,
          primary: expense.supplier_name ?? 'Sin proveedor',
          cells: {
            date,
            invoice: expense.invoice_number ?? '—',
            category: expense.category_name ?? '—',
            total: <Amount value={expense.total} />,
            status,
          },
          mobile: {
            subtitle: expense.invoice_number ?? undefined,
            meta: date,
            amount: <Amount value={expense.total} />,
            status,
          },
          actions: (
            <RowActions
              label={expense.supplier_name ?? 'Gasto'}
              items={[{ label: 'Revisar', href: `/gastos/${expense.id}` }]}
            />
          ),
        }
      })}
      empty={null}
    />
  )
}
