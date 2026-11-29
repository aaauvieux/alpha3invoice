import type { LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/card'

export function EmptyState({
  title,
  description,
  icon: Icon,
  action,
}: {
  title: string
  description: string
  icon: LucideIcon
  action?: React.ReactNode
}) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <span className="inline-flex size-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-600">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="text-base font-medium text-zinc-900">{title}</p>
      <p className="max-w-sm text-sm text-zinc-500">{description}</p>
      {action ? <div className="pt-2">{action}</div> : null}
    </Card>
  )
}
