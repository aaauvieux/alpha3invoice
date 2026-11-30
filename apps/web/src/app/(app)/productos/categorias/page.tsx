import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { FolderTree } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { PageHeader } from '@/components/page-header'
import { EmptyState } from '@/components/empty-state'
import { CategoryCreateForm } from '@/features/products/components/category-create-form'
import { CategoryRow } from '@/features/products/components/category-row'
import { listCategoriesWithCount } from '@/features/products/queries'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Categorías de productos · Alpha3Invoice' }

export default function CategoriasPage() {
  return (
    <Suspense fallback={null}>
      <CategoriasList />
    </Suspense>
  )
}

async function CategoriasList() {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')

  const categories = await listCategoriesWithCount(active.tenant.id)

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Breadcrumbs items={[{ label: 'Productos', href: '/productos' }, { label: 'Categorías' }]} />
      <PageHeader title="Categorías" description="Agrupa tus productos y servicios. Los nombres no distinguen mayúsculas." />

      <Card className="p-5">
        <CategoryCreateForm />
      </Card>

      {categories.length === 0 ? (
        <EmptyState
          icon={FolderTree}
          title="Todavía no tienes categorías"
          description="Crea una para organizar el catálogo. También puedes crearla desde el formulario de producto."
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-zinc-100">
            {categories.map((category) => (
              <CategoryRow
                key={category.id}
                id={category.id}
                name={category.name}
                active={category.active}
                productCount={category.productCount}
              />
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
