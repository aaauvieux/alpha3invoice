'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { SelectField } from '@/components/ui/field'

type CategoryFilterProps = {
  value: string
  categories: { id: string; name: string }[]
}

// Filtro por categoría. Escribe `?categoria=` en la URL y vuelve a la página 1.
export function CategoryFilter({ value, categories }: CategoryFilterProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  return (
    <div className="sm:w-56">
      <SelectField
        id="categoria-filter"
        label="Categoría"
        value={value}
        onValueChange={(next) => {
          const params = new URLSearchParams(searchParams.toString())
          if (next) params.set('categoria', next)
          else params.delete('categoria')
          params.delete('page')
          router.replace(`${pathname}${params.size ? `?${params.toString()}` : ''}`, { scroll: false })
        }}
        options={[{ value: '', label: 'Todas las categorías' }, ...categories.map((category) => ({ value: category.id, label: category.name }))]}
      />
    </div>
  )
}
