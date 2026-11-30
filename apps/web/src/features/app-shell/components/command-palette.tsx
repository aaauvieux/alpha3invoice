'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Banknote, Building2, CreditCard, FileOutput, FilePlus2, FileText, Upload, UserPlus, Wallet } from 'lucide-react'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { formatCurrency } from '@/lib/format'
import { customerLabel } from '@/features/documents/simplified'
import { documentHref } from '@/features/documents/kinds'
import { NAV_SECTIONS } from '../nav'
import { searchPalette, type PaletteResults } from '../search-actions'

const EMPTY: PaletteResults = { customers: [], suppliers: [], invoices: [] }
const DEBOUNCE_MS = 200

// Paleta de comandos (Ctrl/⌘+K): navegación, acciones y búsqueda de clientes y facturas.
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PaletteResults>(EMPTY)
  const [, startTransition] = useTransition()
  const requestId = useRef(0)

  // Búsqueda con debounce. Cada petición lleva un id: sólo se aplica la última.
  useEffect(() => {
    if (!open) return
    const current = ++requestId.current
    const timer = setTimeout(() => {
      startTransition(async () => {
        const next = await searchPalette(query)
        if (current === requestId.current) setResults(next)
      })
    }, DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [query, open])

  const go = (href: string) => {
    onOpenChange(false)
    router.push(href)
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={(value) => {
        onOpenChange(value)
        if (!value) setQuery('')
      }}
      title="Buscar y navegar"
      description="Escribe para buscar clientes o facturas, o elige una acción."
    >
      <CommandInput placeholder="Buscar clientes, proveedores, facturas o módulos…" value={query} onValueChange={setQuery} />
      <CommandList>
        <CommandEmpty>Sin resultados.</CommandEmpty>

        <CommandGroup heading="Acciones">
          <CommandItem value="action-nueva-factura-simplificada" onSelect={() => go('/facturas/nueva?tipo=F2')}>
            <FilePlus2 aria-hidden />
            Nueva factura simplificada
          </CommandItem>
          <CommandItem value="action-nueva-factura" onSelect={() => go('/facturas/nueva')}>
            <FilePlus2 aria-hidden />
            Nueva factura
          </CommandItem>
          <CommandItem value="action-nuevo-cliente" onSelect={() => go('/clientes/nuevo')}>
            <UserPlus aria-hidden />
            Nuevo cliente
          </CommandItem>
          <CommandItem value="action-nuevo-proveedor" onSelect={() => go('/proveedores/nuevo')}>
            <Building2 aria-hidden />
            Nuevo proveedor
          </CommandItem>
          <CommandItem value="action-subir-facturas-gastos" onSelect={() => go('/gastos/subir')}>
            <Upload aria-hidden />
            Subir facturas de gastos
          </CommandItem>
          <CommandItem value="action-nuevo-gasto" onSelect={() => go('/gastos/nuevo')}>
            <CreditCard aria-hidden />
            Nuevo gasto
          </CommandItem>
          <CommandItem value="action-registrar-pago-proveedor" onSelect={() => go('/pagos/nuevo')}>
            <Banknote aria-hidden />
            Registrar pago a proveedor
          </CommandItem>
          <CommandItem value="action-pagos-proveedores" onSelect={() => go('/pagos')}>
            <Banknote aria-hidden />
            Pagos a proveedores
          </CommandItem>
          <CommandItem value="action-nuevo-presupuesto" onSelect={() => go('/presupuestos/nuevo')}>
            <FileText aria-hidden />
            Nuevo presupuesto
          </CommandItem>
          <CommandItem value="action-nuevo-albaran" onSelect={() => go('/albaranes/nuevo')}>
            <FileOutput aria-hidden />
            Nuevo albarán
          </CommandItem>
          <CommandItem value="action-registrar-cobro" onSelect={() => go('/cobros/nuevo')}>
            <Wallet aria-hidden />
            Registrar cobro
          </CommandItem>
        </CommandGroup>

        {results.customers.length > 0 ? (
          <CommandGroup heading="Clientes">
            {results.customers.map((customer) => (
              <CommandItem key={customer.id} value={`cliente ${customer.name} ${customer.nif ?? ""} ${customer.id}`} onSelect={() => go(`/clientes/${customer.id}`)}>
                <span className="truncate">{customer.name}</span>
                {customer.nif ? <span className="num ml-auto text-xs text-muted-foreground">{customer.nif}</span> : null}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}

        {results.suppliers.length > 0 ? (
          <CommandGroup heading="Proveedores">
            {results.suppliers.map((supplier) => (
              <CommandItem key={supplier.id} value={`proveedor ${supplier.name} ${supplier.nif ?? ''} ${supplier.id}`} onSelect={() => go(`/proveedores/${supplier.id}`)}>
                <span className="truncate">{supplier.name}</span>
                {supplier.nif ? <span className="num ml-auto text-xs text-muted-foreground">{supplier.nif}</span> : null}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}

        {results.invoices.length > 0 ? (
          <CommandGroup heading="Facturas">
            {results.invoices.map((invoice) => (
              <CommandItem key={invoice.id} value={`factura ${invoice.number} ${customerLabel(invoice.customer)} ${invoice.id}`} onSelect={() => go(documentHref("invoice", invoice.id))}>
                <span className="num shrink-0">{invoice.number}</span>
                <span className={invoice.customer ? "truncate text-muted-foreground" : "truncate italic text-muted-foreground"}>{customerLabel(invoice.customer)}</span>
                <span className="num ml-auto shrink-0 text-xs">{formatCurrency(invoice.total)}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}

        <CommandSeparator />

        {NAV_SECTIONS.map((section) => (
          <CommandGroup key={section.title ?? 'inicio'} heading={section.title ?? 'General'}>
            {section.items.map((item) => {
              const Icon = item.icon
              return (
                <CommandItem key={item.href} value={`nav-${item.href}`} onSelect={() => go(item.href)}>
                  <Icon aria-hidden />
                  {item.label}
                </CommandItem>
              )
            })}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  )
}
