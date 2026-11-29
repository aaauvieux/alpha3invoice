import Link from 'next/link'
import { Card } from '@/components/ui/card'

type PaginationProps = {
  page: number
  pageSize: number
  total: number
  hrefFor: (page: number) => string
}

// Pie de tabla con rango, total y navegación Anterior/Siguiente.
export function Pagination({ page, pageSize, total, hrefFor }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  return (
    <div className="flex flex-col gap-3 border-t border-zinc-200 px-4 py-3 text-sm text-zinc-600 sm:flex-row sm:items-center sm:justify-between">
      <p>
        Mostrando {from}–{to} de {total}
      </p>
      <div className="flex items-center gap-2">
        <PageLink disabled={page <= 1} href={hrefFor(page - 1)} label="Anterior" />
        <span className="px-2 text-zinc-500">
          Página {page} de {totalPages}
        </span>
        <PageLink disabled={page >= totalPages} href={hrefFor(page + 1)} label="Siguiente" />
      </div>
    </div>
  )
}

function PageLink({ disabled, href, label }: { disabled: boolean; href: string; label: string }) {
  if (disabled) {
    return (
      <span aria-disabled="true" className="rounded-lg px-3 py-1.5 text-zinc-300">
        {label}
      </span>
    )
  }
  return (
    <Link href={href} className="rounded-lg px-3 py-1.5 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900">
      {label}
    </Link>
  )
}

export function TableCard({ children }: { children: React.ReactNode }) {
  return <Card className="overflow-hidden">{children}</Card>
}
