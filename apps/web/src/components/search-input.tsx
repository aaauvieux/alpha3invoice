'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'

const DEBOUNCE_MS = 300

// Buscador que escribe `?q=` en la URL tras una pausa. Siempre vuelve a la página 1.
export function SearchInput({
  initialQuery,
  placeholder,
  label,
}: {
  initialQuery: string
  placeholder: string
  label: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [value, setValue] = useState(initialQuery)
  const lastApplied = useRef(initialQuery)

  useEffect(() => {
    if (value.trim() === lastApplied.current.trim()) return
    const timer = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString())
      const term = value.trim()
      if (term) params.set('q', term)
      else params.delete('q')
      params.delete('page')
      lastApplied.current = value
      router.replace(`${pathname}${params.size ? `?${params.toString()}` : ''}`, { scroll: false })
    }, DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [value, pathname, router, searchParams])

  return (
    <div className="relative w-full sm:max-w-sm">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
      <input
        type="search"
        name="q"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="block w-full rounded-lg border border-zinc-300 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
        autoComplete="off"
      />
    </div>
  )
}
