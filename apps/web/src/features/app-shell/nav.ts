import type { LucideIcon } from 'lucide-react'
import {
  Banknote,
  Building2,
  ChartColumn,
  CreditCard,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Package,
  Receipt,
  Settings,
  Truck,
  Users,
  Wallet,
} from 'lucide-react'

type NavItem = { href: string; label: string; icon: LucideIcon }
export type NavSection = { title: string | null; items: NavItem[] }

export const NAV_SECTIONS: NavSection[] = [
  {
    title: null,
    items: [{ href: '/dashboard', label: 'Inicio', icon: LayoutDashboard }],
  },
  {
    title: 'Ventas',
    items: [
      { href: '/presupuestos', label: 'Presupuestos', icon: FileText },
      { href: '/albaranes', label: 'Albaranes', icon: Truck },
      { href: '/facturas', label: 'Facturas', icon: Receipt },
      { href: '/cobros', label: 'Cobros', icon: Wallet },
    ],
  },
  {
    title: 'Compras',
    items: [
      { href: '/proveedores', label: 'Proveedores', icon: Building2 },
      { href: '/gastos', label: 'Gastos', icon: CreditCard },
      { href: '/pagos', label: 'Pagos', icon: Banknote },
    ],
  },
  {
    title: 'Contactos',
    items: [
      { href: '/clientes', label: 'Clientes', icon: Users },
    ],
  },
  {
    title: 'Catálogo',
    items: [{ href: '/productos', label: 'Productos', icon: Package }],
  },
  {
    title: 'Proyectos',
    items: [{ href: '/proyectos', label: 'Proyectos', icon: FolderKanban }],
  },
  {
    title: 'Informes',
    items: [{ href: '/informes', label: 'Informes', icon: ChartColumn }],
  },
  {
    title: 'Configuración',
    items: [{ href: '/configuracion', label: 'Configuración', icon: Settings }],
  },
]

// Coincide con la ruta y con cualquier subruta (/configuracion/*).
export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function findNavLabel(pathname: string): string | null {
  for (const section of NAV_SECTIONS) {
    const item = section.items.find((i) => isActivePath(pathname, i.href))
    if (item) return item.label
  }
  return null
}
