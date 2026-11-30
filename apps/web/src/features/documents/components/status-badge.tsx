import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { invoiceTone, type StatusTone } from '../status'

export { invoiceTone }

// Colores de estado según docs/DESIGN.md (sección 6). Siempre con texto, nunca sólo color.
const TONE: Record<StatusTone, string> = {
  draft: 'bg-slate-100 text-slate-700 dark:bg-slate-400/15 dark:text-slate-200',
  issued: 'bg-blue-50 text-blue-800 dark:bg-brand/20 dark:text-blue-200',
  accepted: 'bg-sky-50 text-sky-800 dark:bg-sky-400/15 dark:text-sky-200',
  paid: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200',
  pending: 'bg-amber-50 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200',
  rejected: 'bg-red-50 text-red-800 dark:bg-red-400/15 dark:text-red-200',
  cancelled: 'bg-zinc-100 text-zinc-700 dark:bg-slate-400/15 dark:text-slate-200',
}

export function StatusBadge({ status, balance }: { status: string; balance?: number | null }) {
  const { label, tone } = invoiceTone(status, balance)
  return (
    <Badge variant="outline" className={cn('border-transparent font-medium', TONE[tone])}>
      {label}
    </Badge>
  )
}

export function LegacyBadge() {
  return (
    <Badge variant="outline" className="border-transparent bg-zinc-100 font-medium text-zinc-700 dark:bg-slate-400/15 dark:text-slate-200">
      Histórico
    </Badge>
  )
}

export function invoiceTypeLabel(type: string | null): string {
  if (type === 'F2') return 'Simplificada (F2)'
  if (type === 'F1') return 'Completa (F1)'
  return '—'
}
