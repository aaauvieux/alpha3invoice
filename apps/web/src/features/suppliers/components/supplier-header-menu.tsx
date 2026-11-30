'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { toggleSupplierActive } from '../actions'
import { DeleteSupplierDialog } from './delete-supplier-dialog'

// Menú móvil de la ficha de proveedor: editar, activar/desactivar y eliminar (con confirmación).
export function SupplierHeaderMenu({ id, name, active }: { id: string; name: string; active: boolean }) {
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
            <Link href={`/proveedores/${id}/editar`}>Editar</Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => formRef.current?.requestSubmit()}>{active ? 'Desactivar' : 'Activar'}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setDeleteOpen(true)} className="text-destructive focus:text-destructive">
            Eliminar…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <form ref={formRef} action={toggleSupplierActive} className="hidden">
        <input type="hidden" name="id" value={id} />
      </form>
      <DeleteSupplierDialog id={id} name={name} open={deleteOpen} onOpenChange={setDeleteOpen} trigger={false} />
    </>
  )
}
