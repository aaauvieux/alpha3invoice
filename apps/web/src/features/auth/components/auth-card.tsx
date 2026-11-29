import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'

export function AuthCard({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <p className="text-sm font-semibold text-zinc-900">Alpha3Invoice</p>
        </div>
        <Card className="p-6 sm:p-7">
          <div className="mb-6 space-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900">{title}</h1>
            {description ? <p className="text-sm text-zinc-500">{description}</p> : null}
          </div>
          {children}
        </Card>
      </div>
    </main>
  )
}
