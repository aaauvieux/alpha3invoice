import { formatCurrency } from '@/lib/format'
import { BUCKETS, BUCKET_LABELS, type AgingTotals, type Bucket } from '../aging'

// Colores por tramo: al corriente en gris azulado, vencido en ámbar, naranja y rojo según antigüedad.
export const BUCKET_TONE: Record<Bucket, string> = {
  current: 'bg-slate-400',
  '1-30': 'bg-amber-200',
  '31-60': 'bg-amber-400',
  '61-90': 'bg-orange-500',
  '90+': 'bg-red-600',
}

// Barra apilada horizontal con leyenda en texto (el color no es el único canal de información).
export function AgingBar({ totals, label }: { totals: AgingTotals; label: string }) {
  if (totals.total <= 0) {
    return <p className="text-sm text-muted-foreground">No hay saldos pendientes.</p>
  }
  const summary = BUCKETS.map((bucket) => `${BUCKET_LABELS[bucket]}: ${formatCurrency(totals[bucket])}`).join('. ')
  return (
    <div className="space-y-3">
      <div
        role="img"
        aria-label={`${label}. ${summary}`}
        className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
      >
        {BUCKETS.map((bucket) =>
          totals[bucket] > 0 ? (
            <div key={bucket} aria-hidden className={BUCKET_TONE[bucket]} style={{ width: `${(totals[bucket] / totals.total) * 100}%` }} />
          ) : null
        )}
      </div>
      <ul className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-5">
        {BUCKETS.map((bucket) => (
          <li key={bucket} className="flex items-center justify-between gap-2 sm:block">
            <span className="flex items-center gap-2 text-muted-foreground">
              <span aria-hidden className={`inline-block size-2.5 rounded-sm ${BUCKET_TONE[bucket]}`} />
              {bucket === 'current' ? BUCKET_LABELS[bucket] : `${BUCKET_LABELS[bucket]} días`}
            </span>
            <span className="num block font-medium text-foreground">{formatCurrency(totals[bucket])}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
