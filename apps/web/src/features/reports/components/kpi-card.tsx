import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

const percent = new Intl.NumberFormat('es-ES', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })

// Tarjeta de indicador. "change" es la variación frente al año anterior (0,25 = +25 %); null = sin base.
export function KpiCard({
  label,
  value,
  hint,
  change,
  invertGood = false,
}: {
  label: string
  value: string
  hint?: string
  change?: number | null
  // Para indicadores donde bajar es bueno (días de cobro): el color se invierte.
  invertGood?: boolean
}) {
  const hasChange = change !== undefined && change !== null
  const up = hasChange ? change >= 0 : null
  const good = up === null ? null : invertGood ? !up : up
  const Arrow = up === false ? ArrowDownRight : ArrowUpRight
  return (
    <Card className="gap-2 p-5">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className="num text-2xl font-semibold tracking-tight text-foreground">{value}</p>
      {hasChange ? (
        <p className={cn('flex items-center gap-1 text-xs', good ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300')}>
          <Arrow className="size-3.5" aria-hidden />
          {percent.format(change)} frente al año anterior
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </Card>
  )
}
