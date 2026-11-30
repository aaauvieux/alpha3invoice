import 'server-only'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/empty-state'
import { Pagination } from '@/components/pagination'
import { getActiveTenant } from '@/lib/tenant'
import { todayInMadrid } from '@/lib/dates'
import { FileOutput, Plus } from 'lucide-react'
import { getCustomer } from '../customers/queries'
import { formatCurrency } from '@/lib/format'
import { PAGE_SIZE, listDocuments, parseDateParam, parsePage, sanitizeSearch, sumDocuments, type InvoiceFilters, type ListTab } from './queries'
import { deliveryBadge, quoteBadge, DELIVERY_TABS, QUOTE_TABS } from './lifecycle'
import { DocList, type DocListRow } from './components/doc-list'
import { DocumentListFilters } from './components/list-filters'
import { KIND_PATH, KIND_PLURAL, documentHref, type DocKind } from './kinds'
import type { CustomerHit } from './actions'

type RawParams = { q?: string; page?: string; tab?: string; desde?: string; hasta?: string; cliente?: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const TAB_LABELS: Record<ListTab, string> = {
  draft: 'Borradores',
  pending: 'Pendientes',
  accepted: 'Aceptados',
  rejected: 'Rechazados',
  invoiced: 'Facturados',
  all: 'Todos',
}

// Lista de presupuestos o albaranes: búsqueda, fechas, cliente, pestañas de estado, paginación y total filtrado.
export async function DocumentListView({
  kind,
  raw,
  newLabel,
  description,
  facturable,
}: {
  kind: Extract<DocKind, 'quote' | 'delivery_note'>
  raw: RawParams
  newLabel: string
  description: string
  facturable: boolean
}) {
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id
  const todayYmd = todayInMadrid()
  const basePath = documentHref(kind)

  const tabs = kind === 'quote' ? QUOTE_TABS : DELIVERY_TABS
  const tab = (tabs as readonly string[]).includes(raw.tab ?? '') ? (raw.tab as ListTab) : 'all'
  const clienteId = UUID.test(raw.cliente ?? '') ? (raw.cliente as string) : ''
  const customerRow = clienteId ? await getCustomer(tenantId, clienteId) : null
  const customer: CustomerHit | null = customerRow
    ? { id: customerRow.id, legal_name: customerRow.legal_name, nif: customerRow.nif, country_code: customerRow.country_code }
    : null
  const filters: InvoiceFilters = {
    q: sanitizeSearch(raw.q),
    estado: 'todas',
    desde: parseDateParam(raw.desde),
    hasta: parseDateParam(raw.hasta),
    cliente: customer?.id ?? '',
    page: parsePage(raw.page),
  }
  const params = { q: filters.q, desde: filters.desde, hasta: filters.hasta, cliente: filters.cliente, tab }

  const [{ items, total, conversions }, sum] = await Promise.all([
    listDocuments(tenantId, { docTypes: [kind], filters, tab }),
    sumDocuments(tenantId, { docTypes: [kind], filters, tab }),
  ])
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  if (filters.page > totalPages) redirect(listHref(basePath, { ...params, page: String(totalPages) }))

  const rows: DocListRow[] = items.map((item) => {
    const conversion = conversions[item.id]
    const converted = conversion?.targetNumbers ?? []
    const invoiced = conversion?.invoiced === true
    const badge =
      kind === 'quote'
        ? quoteBadge({ status: item.status, validUntil: item.due_date, todayYmd })
        : deliveryBadge({ status: item.status, invoiced })
    return {
      id: item.id,
      number: item.full_number ?? 'Borrador',
      date: item.issue_date,
      customer: item.customer_name ?? item.customer?.legal_name ?? null,
      total: Number(item.total),
      badge,
      converted,
      selectable: kind === 'delivery_note' && item.status !== 'draft' && !invoiced,
    }
  })

  const hasFilters = filters.q !== '' || filters.desde !== '' || filters.hasta !== '' || filters.cliente !== ''
  const summary = (
    <p className="text-sm text-muted-foreground">
      Total de {sum.count === 1 ? '1 documento' : `${sum.count} documentos`} filtrados:{' '}
      <span className="num font-medium text-foreground">{formatCurrency(sum.total)}</span>
    </p>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title={KIND_PLURAL[kind]}
        description={`${total === 1 ? '1 documento' : `${total} documentos`}. ${description}`}
        actions={
          <Button asChild>
            <Link href={KIND_PATH[kind].create}>
              <Plus data-icon="inline-start" aria-hidden />
              {newLabel}
            </Link>
          </Button>
        }
      />

      <nav aria-label={`Estados de ${KIND_PLURAL[kind].toLowerCase()}`} className="flex flex-wrap gap-1 border-b border-border">
        {(tabs as readonly ListTab[]).map((item) => {
          const selected = item === tab
          return (
            <Link
              key={item}
              href={listHref(basePath, { ...params, tab: item, page: undefined })}
              aria-current={selected ? 'page' : undefined}
              className={`-mb-px border-b-2 px-3.5 py-2 text-sm transition-colors ${
                selected ? 'border-brand font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {TAB_LABELS[item]}
            </Link>
          )
        })}
      </nav>

      <DocumentListFilters basePath={basePath} q={filters.q} desde={filters.desde} hasta={filters.hasta} customer={customer} tab={tab} />

      {rows.length === 0 ? (
        <EmptyState
          icon={FileOutput}
          title={hasFilters ? 'Sin resultados' : `Todavía no hay ${KIND_PLURAL[kind].toLowerCase()}`}
          description={hasFilters ? 'Prueba con otros filtros o quítalos.' : 'Crea un borrador: se guarda hasta que lo emitas.'}
          action={
            <Link href={KIND_PATH[kind].create} className="text-sm font-medium text-foreground underline-offset-4 hover:underline">
              {newLabel}
            </Link>
          }
        />
      ) : (
        <>
          <DocList rows={rows} kind={kind} facturable={facturable} summary={summary} />
          <Pagination page={filters.page} pageSize={PAGE_SIZE} total={total} hrefFor={(page) => listHref(basePath, { ...params, page: String(page) })} />
        </>
      )}
    </div>
  )
}

function listHref(basePath: string, params: RawParams & { cliente?: string; desde?: string; hasta?: string }) {
  const search = new URLSearchParams()
  if (params.q) search.set('q', params.q)
  if (params.desde) search.set('desde', params.desde)
  if (params.hasta) search.set('hasta', params.hasta)
  if (params.cliente) search.set('cliente', params.cliente)
  if (params.tab && params.tab !== 'all') search.set('tab', params.tab)
  if (params.page && params.page !== '1') search.set('page', params.page)
  const query = search.toString()
  return query ? `${basePath}?${query}` : basePath
}
