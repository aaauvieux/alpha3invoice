import type { LucideIcon } from 'lucide-react'
import {
  Building2,
  ChartColumn,
  CreditCard,
  FileCog,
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

// exact: sólo activo en la ruta exacta (evita que el índice de Configuración quede activo en sus subrutas).
export type NavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean }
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
    items: [{ href: '/gastos', label: 'Gastos', icon: CreditCard }],
  },
  {
    title: 'Contactos',
    items: [
      { href: '/clientes', label: 'Clientes', icon: Users },
      { href: '/proveedores', label: 'Proveedores', icon: Building2 },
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
    items: [
      { href: '/configuracion', label: 'Configuración', icon: Settings, exact: true },
      { href: '/configuracion/documentos', label: 'Documentos', icon: FileCog },
    ],
  },
]

export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  return item.exact ? pathname === item.href : isActivePath(pathname, item.href)
}

export function findNavLabel(pathname: string): string | null {
  for (const section of NAV_SECTIONS) {
    const item = section.items.find((i) => isNavItemActive(pathname, i))
    if (item) return item.label
  }
  return null
}
