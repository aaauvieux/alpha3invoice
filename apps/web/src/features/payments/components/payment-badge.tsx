import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { ToneInfo } from '../status'

// Colores de cobro según docs/DESIGN.md: Pendiente ámbar, Parcial azul celeste, Cobrada esmeralda, Vencida rojo.
const TONE: Record<ToneInfo['tone'], string> = {
  pending: 'bg-amber-50 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200',
  partial: 'bg-sky-50 text-sky-800 dark:bg-sky-400/15 dark:text-sky-200',
  paid: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200',
  overdue: 'bg-red-50 text-red-800 dark:bg-red-400/15 dark:text-red-200',
  cancelled: 'bg-zinc-100 text-zinc-700 dark:bg-slate-400/15 dark:text-slate-200',
  applied: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200',
}

export function PaymentBadge({ info }: { info: ToneInfo }) {
  return <Badge variant="outline" className={cn('border-transparent font-medium', TONE[info.tone])}>{info.label}</Badge>
}
