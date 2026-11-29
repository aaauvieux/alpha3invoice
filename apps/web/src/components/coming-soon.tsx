import type { LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/card'

export function ComingSoon({ title, icon: Icon }: { title: string; icon: LucideIcon }) {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">{title}</h1>
      </header>
      <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <span className="inline-flex size-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-600">
          <Icon className="size-5" aria-hidden />
        </span>
        <p className="text-base font-medium text-zinc-900">Próximamente</p>
        <p className="max-w-sm text-sm text-zinc-500">Esta sección estará disponible en una próxima versión.</p>
      </Card>
    </div>
  )
}
