import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { Badge as BadgeInfo, BadgeTone } from '../lifecycle'

// Colores de estado de presupuestos, albaranes y rectificativas (docs/DESIGN.md, sección 6). Siempre con texto.
const TONE: Record<BadgeTone, string> = {
  draft: 'bg-slate-100 text-slate-700 dark:bg-slate-400/15 dark:text-slate-200',
  pending: 'bg-amber-50 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200',
  accepted: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200',
  rejected: 'bg-red-50 text-red-800 dark:bg-red-400/15 dark:text-red-200',
  expired: 'bg-red-50 text-red-800 dark:bg-red-400/15 dark:text-red-200',
  converted: 'bg-sky-50 text-sky-800 dark:bg-sky-400/15 dark:text-sky-200',
  invoiced: 'bg-blue-50 text-blue-800 dark:bg-brand/20 dark:text-blue-200',
  corrective: 'bg-rose-50 text-rose-800 dark:bg-rose-400/15 dark:text-rose-200',
}

export function ToneBadge({ badge }: { badge: BadgeInfo }) {
  return <Badge variant="outline" className={cn('border-transparent font-medium', TONE[badge.tone])}>{badge.label}</Badge>
}
