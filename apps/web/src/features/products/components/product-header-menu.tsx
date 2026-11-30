'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { toggleProductActive } from '../actions'
import { DeleteProductDialog } from './delete-product-dialog'

// Menú móvil de la ficha de producto: editar, activar/desactivar y eliminar (con confirmación).
export function ProductHeaderMenu({ id, name, active }: { id: string; name: string; active: boolean }) {
  const formRef = useRef<HTMLFormElement>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">Más acciones</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link href={`/productos/${id}/editar`}>Editar</Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => formRef.current?.requestSubmit()}>{active ? 'Desactivar' : 'Activar'}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setDeleteOpen(true)} className="text-destructive focus:text-destructive">
            Eliminar…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <form ref={formRef} action={toggleProductActive} className="hidden">
        <input type="hidden" name="id" value={id} />
      </form>
      <DeleteProductDialog id={id} name={name} open={deleteOpen} onOpenChange={setDeleteOpen} trigger={false} />
    </>
  )
}
