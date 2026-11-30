'use client'

import Link from 'next/link'
import { MoreHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

export type RowAction = { label: string; href: string }

// Menú de acciones con enlaces. Con "text" muestra una etiqueta (p. ej. "Más acciones") en lugar del icono.
// Recibe datos planos, así que puede llamarse desde servidor.
export function RowActions({ label, items, text }: { label: string; items: RowAction[]; text?: string }) {
  if (items.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {text ? (
          <Button variant="outline" aria-label={`${text}: ${label}`}>
            {text}
          </Button>
        ) : (
          <Button variant="ghost" size="icon" aria-label={`Acciones: ${label}`}>
            <MoreHorizontal aria-hidden />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((item) => (
          <DropdownMenuItem key={item.label} asChild>
            <Link href={item.href}>{item.label}</Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
