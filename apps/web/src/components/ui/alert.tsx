import type { ReactNode } from 'react'
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

type Tone = 'error' | 'success' | 'info' | 'warning'

const TONES: Record<Tone, { box: string; icon: typeof Info }> = {
  error: { box: 'border-destructive/30 bg-destructive/10 text-destructive dark:text-red-300', icon: AlertCircle },
  success: {
    box: 'border-emerald-600/30 bg-emerald-50 text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-200',
    icon: CheckCircle2,
  },
  info: { box: 'border-border bg-muted text-foreground', icon: Info },
  warning: {
    box: 'border-amber-500/40 bg-amber-50 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200',
    icon: TriangleAlert,
  },
}

// Aviso en línea (no toast). Errores con role="alert"; el resto con role="status".
export function Alert({ tone, children }: { tone: Tone; children: ReactNode }) {
  const { box, icon: Icon } = TONES[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('flex gap-2.5 rounded-lg border px-3 py-2.5 text-sm', box)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  )
}
