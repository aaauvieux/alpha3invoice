import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { PageHeader } from '@/components/page-header'
import { ExpenseForm } from '@/features/expenses/components/expense-form'
import { emptyFormDefaults } from '@/features/expenses/form-defaults'
import { listExpenseCategories, listSupplierOptions } from '@/features/expenses/queries'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Nuevo gasto · Alpha3Invoice' }

export default function NuevoGastoPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ label: 'Compras' }, { label: 'Gastos', href: '/gastos' }, { label: 'Nuevo gasto' }]} />
        <PageHeader title="Nuevo gasto" description="Registro manual, sin factura adjunta. Puedes guardarlo como borrador y confirmarlo después." />
      </div>
      <Suspense fallback={null}>
        <NuevoGastoForm />
      </Suspense>
    </div>
  )
}

async function NuevoGastoForm() {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id
  const [suppliers, categories] = await Promise.all([listSupplierOptions(tenantId), listExpenseCategories(tenantId, { activeOnly: true })])

  return (
    <ExpenseForm
      mode="create"
      defaults={emptyFormDefaults()}
      suppliers={suppliers.map((s) => ({ id: s.id, label: `${s.legal_name}${s.nif ? ` · ${s.nif}` : ''}${s.active ? '' : ' (inactivo)'}` }))}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
    />
  )
}
