'use client'

import Link from 'next/link'
import { useRef } from 'react'
import { ArrowLeftRight, Check } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { selectTenant } from '@/features/tenants/actions'

export type CompanyOption = { id: string; legalName: string; nif: string }

// Selector de empresa en la barra superior. Con una sola empresa no se muestra.
export function TenantSwitcher({ companies, activeId }: { companies: CompanyOption[]; activeId: string }) {
  if (companies.length < 2) return null
  const active = companies.find((company) => company.id === activeId) ?? companies[0]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="max-w-56" aria-label={`Empresa: ${active.legalName}. Cambiar de empresa`}>
          <ArrowLeftRight data-icon="inline-start" aria-hidden />
          <span className="hidden truncate md:inline">{active.legalName}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel>Tus empresas</DropdownMenuLabel>
        {companies.map((company) => (
          <CompanyItem key={company.id} company={company} current={company.id === active.id} />
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/seleccionar-empresa">Ver todas</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// Una empresa del menú: envía el formulario de la acción existente y avisa con un toast.
function CompanyItem({ company, current }: { company: CompanyOption; current: boolean }) {
  const formRef = useRef<HTMLFormElement>(null)
  return (
    <>
      <DropdownMenuItem
        disabled={current}
        onSelect={() => {
          toast.success(`Has cambiado a ${company.legalName}`)
          formRef.current?.requestSubmit()
        }}
        className="flex items-start gap-2"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{company.legalName}</span>
          <span className="num block text-xs text-muted-foreground">{company.nif}</span>
        </span>
        {current ? <Check className="mt-0.5 size-4 shrink-0" aria-label="Empresa actual" /> : null}
      </DropdownMenuItem>
      <form ref={formRef} action={selectTenant} className="hidden">
        <input type="hidden" name="tenantId" value={company.id} />
      </form>
    </>
  )
}
