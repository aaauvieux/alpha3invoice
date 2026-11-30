import { Suspense, type ReactNode } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Pencil, Power } from 'lucide-react'
import * as z from 'zod'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DeleteSupplierDialog } from '@/features/suppliers/components/delete-supplier-dialog'
import { SupplierHeaderMenu } from '@/features/suppliers/components/supplier-header-menu'
import { toggleSupplierActive } from '@/features/suppliers/actions'
import { getSupplier } from '@/features/suppliers/queries'
import { SupplierExpensesSection } from '@/features/expenses/components/supplier-expenses-section'
import { SupplierStatementSection } from '@/features/supplier-payments/components/supplier-statement-section'
import { SupplierPaymentsSection } from '@/features/supplier-payments/components/supplier-payments-section'
import { formatIban } from '@/lib/validators/iban'
import { getActiveTenant } from '@/lib/tenant'
import { formatDateOnly, todayInMadrid } from '@/lib/dates'
import { SUPPLIER_TABS, type SupplierTab } from '@/features/suppliers/tabs'

export const metadata = { title: 'Proveedor · Alpha3Invoice' }

type Params = Promise<{ id: string }>
type SearchParams = Promise<{ tab?: string; desde?: string; hasta?: string; page?: string }>

export default function ProveedorFichaPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <ProveedorFicha params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function ProveedorFicha({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await connection()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const { tab, desde, hasta, page } = await searchParams
  const paymentsPage = Math.max(1, Number.parseInt(page ?? '1', 10) || 1)
  const section: SupplierTab = (SUPPLIER_TABS as readonly string[]).includes(tab ?? '') ? (tab as SupplierTab) : 'datos'
  // Estado de cuenta: por defecto, desde el 1 de enero del año en curso hasta hoy (zona Madrid).
  const today = todayInMadrid()
  const statementFrom = desde ?? `${today.slice(0, 4)}-01-01`
  const statementTo = hasta ?? today

  const active = await getActiveTenant()
  if (!active) redirect('/')
  const supplier = await getSupplier(active.tenant.id, id)
  if (!supplier) notFound()

  const termsLabel = supplier.payment_terms_days === null ? 'Contado' : `${supplier.payment_terms_days} días`

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ label: 'Proveedores', href: '/proveedores' }, { label: supplier.legal_name }]} />
        <PageHeader
          title={supplier.legal_name}
          description={
            <span className="flex flex-wrap items-center gap-2">
              {supplier.active ? (
                <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">Activo</span>
              ) : (
                <span className="inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-slate-400/15 dark:text-slate-200">Inactivo</span>
              )}
              <span>{supplier.nif ? `NIF ${supplier.nif}` : 'Sin NIF'}</span>
            </span>
          }
          primary={
            <Button asChild>
              <Link href={`/proveedores/${supplier.id}/editar`}>
                <Pencil data-icon="inline-start" aria-hidden />
                Editar
              </Link>
            </Button>
          }
          mobileMenu={<SupplierHeaderMenu id={supplier.id} name={supplier.legal_name} active={supplier.active} />}
          actions={
            <>
              <Button variant="outline" asChild>
                <Link href={`/pagos/nuevo?proveedor=${supplier.id}`}>Registrar pago</Link>
              </Button>
              <form action={toggleSupplierActive}>
                <input type="hidden" name="id" value={supplier.id} />
                <Button variant="outline" type="submit">
                  <Power data-icon="inline-start" aria-hidden />
                  {supplier.active ? 'Desactivar' : 'Activar'}
                </Button>
              </form>
              <DeleteSupplierDialog id={supplier.id} name={supplier.legal_name} />
            </>
          }
        />
      </div>

      <nav aria-label="Secciones del proveedor" className="flex gap-1 overflow-x-auto border-b border-border">
        {SUPPLIER_TABS.map((tab) => (
          <Link
            key={tab}
            href={tab === 'datos' ? `/proveedores/${supplier.id}` : `/proveedores/${supplier.id}?tab=${tab}`}
            aria-current={tab === section ? 'page' : undefined}
            className={`-mb-px whitespace-nowrap border-b-2 px-3 pb-3 text-sm ${tab === section ? 'border-brand font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
          >
            {TAB_LABEL[tab]}
          </Link>
        ))}
      </nav>

      {section === 'datos' ? (
        <Card className="p-6">
          <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
            <Field label="Razón social" value={supplier.legal_name} />
            <Field label="NIF / CIF" value={supplier.nif} />
            <Field label="Dirección" value={supplier.address_line} className="sm:col-span-2" />
            <Field label="Ciudad" value={supplier.city} />
            <Field label="Código postal" value={supplier.postal_code} />
            <Field label="Provincia" value={supplier.province} />
            <Field label="País" value={supplier.country} />
            <Field label="Email" value={supplier.email} />
            <Field label="Teléfono" value={supplier.phone} />
            <Field label="IBAN" value={supplier.iban ? formatIban(supplier.iban) : null} className="sm:col-span-2" mono />
            <Field label="Condiciones de pago" value={termsLabel} />
            <Field label="Alta" value={supplier.created_at ? formatDateOnly(supplier.created_at.slice(0, 10)) : null} />
            <Field label="Notas" value={supplier.notes} className="sm:col-span-2" multiline />
          </dl>
        </Card>
      ) : section === 'gastos' ? (
        <SupplierExpensesSection tenantId={active.tenant.id} supplierId={supplier.id} />
      ) : section === 'pagos' ? (
        <SupplierPaymentsSection tenantId={active.tenant.id} supplierId={supplier.id} page={paymentsPage} />
      ) : section === 'cuenta' ? (
        <SupplierStatementSection tenantId={active.tenant.id} supplierId={supplier.id} from={statementFrom} to={statementTo} basePath={`/proveedores/${supplier.id}`} />
      ) : (
        <Card className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <p className="text-base font-medium text-foreground">Próximamente</p>
          <p className="max-w-sm text-sm text-muted-foreground">Esta sección se activará cuando estén disponibles los gastos y los pagos a proveedores.</p>
        </Card>
      )}
    </div>
  )
}

const TAB_LABEL: Record<SupplierTab, string> = {
  datos: 'Datos',
  gastos: 'Gastos',
  pagos: 'Pagos',
  cuenta: 'Estado de cuenta',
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
    <span className={`${multiline ? 'whitespace-pre-line' : ''} ${mono ? 'font-mono tabular-nums' : ''} text-foreground`}>{value}</span>
  ) : (
    <span className="text-muted-foreground">—</span>
  )
  return (
    <div className={`space-y-1 ${className}`}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm">{content}</dd>
    </div>
  )
}
