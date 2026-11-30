import { Suspense, type ReactNode } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ChevronLeft, Pencil, Power } from 'lucide-react'
import * as z from 'zod'
import { Card } from '@/components/ui/card'
import { DeleteCustomerDialog } from '@/features/customers/components/delete-customer-dialog'
import { toggleCustomerActive } from '@/features/customers/actions'
import { getCustomer } from '@/features/customers/queries'
import { CustomerCobros } from '@/features/payments/components/customer-cobros'
import { CustomerStatement } from '@/features/statements/components/customer-statement'
import { periodFromParams } from '@/features/statements/exports'
import type { Period } from '@/features/statements/periods'
import { todayInMadrid } from '@/lib/dates'
import { formatIban } from '@/lib/validators/iban'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Cliente · Alpha3Invoice' }

type Params = Promise<{ id: string }>
type SearchParams = Promise<{ tab?: string; periodo?: string; desde?: string; hasta?: string }>

export default function ClienteFichaPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <ClienteFicha params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function ClienteFicha({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await connection()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const { tab, periodo, desde, hasta } = await searchParams

  const active = await getActiveTenant()
  if (!active) redirect('/')

  const customer = await getCustomer(active.tenant.id, id)
  if (!customer) notFound()
  const section = tab === 'cobros' ? 'cobros' : tab === 'cuenta' ? 'cuenta' : 'documentos'
  const todayYmd = todayInMadrid()
  const requested = periodFromParams({ periodo, desde, hasta }, todayYmd)
  const period = requested.ok ? requested.period : (periodFromParams({ periodo: 'year' }, todayYmd) as { ok: true; period: Period }).period
  const periodError = requested.ok ? null : requested.error

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-3">
        <Link href="/clientes" className="inline-flex items-center gap-1 text-sm text-zinc-600 hover:text-zinc-900">
          <ChevronLeft className="size-4" aria-hidden />
          Clientes
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">{customer.legal_name}</h1>
              {customer.active ? (
                <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">Activo</span>
              ) : (
                <span className="inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">Inactivo</span>
              )}
            </div>
            <p className="text-sm text-zinc-500">{customer.nif ? `NIF ${customer.nif}` : 'Sin NIF'}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/clientes/${customer.id}/editar`}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              <Pencil className="size-4" aria-hidden />
              Editar
            </Link>
            <form action={toggleCustomerActive}>
              <input type="hidden" name="id" value={customer.id} />
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                <Power className="size-4" aria-hidden />
                {customer.active ? 'Desactivar' : 'Activar'}
              </button>
            </form>
            <DeleteCustomerDialog id={customer.id} name={customer.legal_name} />
          </div>
        </div>
      </div>


      <Card className="p-6">
        <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          <Field label="Nombre / Razón social" value={customer.legal_name} />
          <Field label="NIF / CIF" value={customer.nif} />
          <Field label="Dirección" value={customer.address_line} className="sm:col-span-2" />
          <Field label="Ciudad" value={customer.city} />
          <Field label="Código postal" value={customer.postal_code} />
          <Field label="Provincia" value={customer.province} />
          <Field label="País" value={customer.country} />
          <Field label="Email" value={customer.email} />
          <Field label="Teléfono" value={customer.phone} />
          <Field label="IBAN" value={customer.iban ? formatIban(customer.iban) : null} className="sm:col-span-2" mono />
          <Field label="Notas" value={customer.notes} className="sm:col-span-2" multiline />
        </dl>
      </Card>

      <nav aria-label="Secciones del cliente" className="flex gap-1 border-b border-zinc-200">
        <TabLink href={`/clientes/${customer.id}`} active={section === 'documentos'}>
          Documentos
        </TabLink>
        <TabLink href={`/clientes/${customer.id}?tab=cobros`} active={section === 'cobros'}>
          Cobros
        </TabLink>
        <TabLink href={`/clientes/${customer.id}?tab=cuenta`} active={section === 'cuenta'}>
          Estado de cuenta
        </TabLink>
        <span aria-disabled="true" className="-mb-px border-b-2 border-transparent px-3 pb-3 text-sm text-zinc-400">
          Proyectos
        </span>
      </nav>

      {section === 'cobros' ? (
        <CustomerCobros tenantId={active.tenant.id} customerId={customer.id} />
      ) : section === 'cuenta' ? (
        <CustomerStatement
          tenantId={active.tenant.id}
          customer={customer}
          companyName={active.tenant.legal_name}
          todayYmd={todayYmd}
          period={period}
          periodo={period.preset}
          desde={period.from ?? ''}
          hasta={period.to ?? ''}
          error={periodError}
        />
      ) : (
        <Card className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <p className="text-base font-medium text-zinc-900">Próximamente</p>
          <p className="max-w-sm text-sm text-zinc-500">Los documentos de este cliente se mostrarán aquí.</p>
        </Card>
      )}
    </div>
  )
}

function TabLink({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`-mb-px border-b-2 px-3 pb-3 text-sm ${active ? 'border-brand font-medium text-zinc-900' : 'border-transparent text-zinc-500 hover:text-zinc-900'}`}
    >
      {children}
    </Link>
  )
}

function Field({
  label,
  value,
  className = '',
  mono = false,
  multiline = false,
}: {
  label: string
  value: string | null
  className?: string
  mono?: boolean
  multiline?: boolean
}) {
  const content: ReactNode = value ? (
    <span className={`${multiline ? 'whitespace-pre-line' : ''} ${mono ? 'font-mono tabular-nums' : ''} text-zinc-900`}>
      {value}
    </span>
  ) : (
    <span className="text-zinc-400">—</span>
  )
  return (
    <div className={`space-y-1 ${className}`}>
      <dt className="text-sm text-zinc-500">{label}</dt>
      <dd className="text-sm">{content}</dd>
    </div>
  )
}

