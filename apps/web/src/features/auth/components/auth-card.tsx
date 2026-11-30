import type { ReactNode } from 'react'
import { BrandMark, BrandWordmark } from '@/components/brand/brand'
import { CircuitPattern } from '@/components/brand/circuit-pattern'
import { Card } from '@/components/ui/card'

// Pantallas de acceso en dos paneles. En escritorio: panel navy de marca a la izquierda y formulario a la derecha.
// En móvil: una sola columna con la marca encima del formulario.
export function AuthCard({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden bg-navy text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div aria-hidden className="absolute inset-0 bg-brand-glow" />
        <CircuitPattern className="pointer-events-none absolute inset-0 text-white/[0.08]" />

        <div className="relative flex items-center gap-3">
          <BrandMark height={36} />
          <span className="font-brand text-lg font-semibold">Alpha3Invoice</span>
        </div>

        <div className="relative max-w-md space-y-4">
          <h2 className="text-4xl font-semibold leading-tight tracking-tight text-balance">
            Facturación conforme a VERI*Factu, clara y sin complicaciones
          </h2>
          <p className="text-base text-slate-300">
            Emite, envía y controla tus facturas y tus cobros desde un único lugar.
          </p>
        </div>

        <div className="relative flex items-center gap-2 text-sm text-slate-300">
          by
          <BrandWordmark tone="white" height={14} />
        </div>
      </aside>

      <div className="flex flex-col items-center justify-center gap-6 px-4 py-12 sm:px-8">
        <div className="flex w-full max-w-sm flex-col items-center gap-2 text-center lg:hidden">
          <BrandMark height={36} />
          <p className="font-brand text-base font-semibold text-navy dark:text-white">Alpha3Invoice</p>
        </div>

        <div className="w-full max-w-sm space-y-6">
          <Card className="p-6 sm:p-7">
            <div className="mb-6 space-y-1.5">
              <h1 className="text-xl font-semibold tracking-tight text-foreground">{title}</h1>
              {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
            </div>
            {children}
          </Card>
          <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground lg:hidden">
            by
            <BrandWordmark tone="navy" height={12} className="dark:hidden" />
            <BrandWordmark tone="white" height={12} className="hidden dark:inline" />
          </p>
        </div>
      </div>
    </main>
  )
}
