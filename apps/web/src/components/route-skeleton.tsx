import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

// Esqueleto de listado: cabecera, barra de filtros y tabla. Se usa en loading.tsx de cada lista.
export function ListSkeleton({ label }: { label: string }) {
  return (
    <div className="mx-auto max-w-6xl space-y-6" role="status" aria-label={label}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-10 w-40" />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-10 w-full sm:max-w-xs" />
        <Skeleton className="h-10 w-64" />
      </div>
      <Card className="gap-0 overflow-hidden p-0">
        <div className="space-y-3 p-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      </Card>
      <span className="sr-only">{label}…</span>
    </div>
  )
}

// Esqueleto de ficha o editor: cabecera, migas y tarjetas de datos.
export function DetailSkeleton({ label }: { label: string }) {
  return (
    <div className="mx-auto max-w-4xl space-y-6" role="status" aria-label={label}>
      <div className="space-y-3">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-4 w-40" />
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-full" />
            </div>
          ))}
        </CardContent>
      </Card>
      <span className="sr-only">{label}…</span>
    </div>
  )
}
