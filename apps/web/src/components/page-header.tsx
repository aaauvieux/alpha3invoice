import Link from 'next/link'
import type { ReactNode } from 'react'
import { RowActions, type RowAction } from '@/components/row-actions'
import { Button } from '@/components/ui/button'

// Cabecera de página compartida.
// Modo simple: "actions" y "secondary" (enlaces) visibles en escritorio; en móvil, los enlaces van al menú "Más acciones".
// Modo dividido (con "primary" o "mobileMenu"): en móvil se ve sólo la acción principal y el menú propio;
// en escritorio, todo en línea.
export function PageHeader({
  title,
  description,
  actions,
  secondary = [],
  eyebrow,
  primary,
  mobileMenu,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
  secondary?: RowAction[]
  eyebrow?: ReactNode
  primary?: ReactNode
  mobileMenu?: ReactNode
}) {
  const split = primary !== undefined || mobileMenu !== undefined
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1.5">
        {eyebrow ? <div className="text-sm text-muted-foreground">{eyebrow}</div> : null}
        <h1 className="text-2xl font-semibold tracking-tight text-foreground [overflow-wrap:anywhere]">{title}</h1>
        {description ? <div className="text-sm text-muted-foreground">{description}</div> : null}
      </div>
      {split ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden flex-wrap items-center gap-2 md:flex">
            {secondary.map((item) => (
              <Button key={item.label} variant="outline" asChild>
                <Link href={item.href}>{item.label}</Link>
              </Button>
            ))}
            {actions}
            {primary}
          </div>
          <div className="flex w-full items-center justify-end gap-2 md:hidden">
            {primary}
            {mobileMenu ?? (secondary.length > 0 ? <RowActions label={title} items={secondary} text="Más acciones" /> : null)}
          </div>
        </div>
      ) : actions || secondary.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {secondary.length > 0 ? (
            <>
              <div className="hidden flex-wrap gap-2 md:flex">
                {secondary.map((item) => (
                  <Button key={item.label} variant="outline" asChild>
                    <Link href={item.href}>{item.label}</Link>
                  </Button>
                ))}
              </div>
              <div className="md:hidden">
                <RowActions label={title} items={secondary} text="Más acciones" />
              </div>
            </>
          ) : null}
          {actions}
        </div>
      ) : null}
    </header>
  )
}
