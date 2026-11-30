import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Receipt } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/empty-state'
import { ExpenseCategoryCreateForm } from '@/features/expenses/components/expense-category-create-form'
import { ExpenseCategoryRow } from '@/features/expenses/components/expense-category-row'
import { listExpenseCategoriesWithUsage } from '@/features/expenses/category-queries'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Gastos · Configuración · Alpha3Invoice' }

export default function ConfiguracionGastosPage() {
  return (
    <Suspense fallback={null}>
      <CategoriasGastos />
    </Suspense>
  )
}

async function CategoriasGastos() {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const canEdit = active.role !== 'member'
  const categories = await listExpenseCategoriesWithUsage(active.tenant.id)

  return (
    <div className="space-y-6">
      {canEdit ? (
        <Card className="p-5">
          <div className="mb-4 space-y-1">
            <h2 className="text-base font-semibold text-foreground">Categorías de gastos</h2>
            <p className="text-sm text-muted-foreground">
              Las categorías inactivas dejan de ofrecerse al registrar gastos, pero siguen en los gastos que ya las usan.
            </p>
          </div>
          <ExpenseCategoryCreateForm />
        </Card>
      ) : (
        <Alert tone="info">Tienes acceso de solo lectura a estas categorías.</Alert>
      )}

      {categories.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="Todavía no hay categorías de gastos"
          description="Crea la primera para clasificar tus facturas recibidas."
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="divide-y divide-border" aria-label="Categorías de gastos">
            {categories.map((category) => (
              <ExpenseCategoryRow
                key={category.id}
                id={category.id}
                name={category.name}
                active={category.active}
                expenseCount={category.expenseCount}
                canEdit={canEdit}
              />
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
