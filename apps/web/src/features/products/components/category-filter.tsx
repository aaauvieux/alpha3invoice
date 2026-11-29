'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { inputClass } from '@/components/ui/field'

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
    <div className="space-y-1.5 sm:w-56">
      <label htmlFor="categoria-filter" className="sr-only">
        Filtrar por categoría
      </label>
      <select
        id="categoria-filter"
        value={value}
        onChange={(event) => {
          const params = new URLSearchParams(searchParams.toString())
          if (event.target.value) params.set('categoria', event.target.value)
          else params.delete('categoria')
          params.delete('page')
          router.replace(`${pathname}${params.size ? `?${params.toString()}` : ''}`, { scroll: false })
        }}
        className={inputClass}
      >
        <option value="">Todas las categorías</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </select>
    </div>
  )
}
