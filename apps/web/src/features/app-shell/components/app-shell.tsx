'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { ArrowLeftRight, ChevronsLeft, ChevronsRight, Menu, X } from 'lucide-react'
import { signOut } from '@/features/auth/actions'
import { NAV_SECTIONS, findNavLabel, isNavItemActive, type NavSection } from '../nav'

type AppShellProps = {
  companyName: string
  email: string
  multiCompany: boolean
  children: ReactNode
}

export function AppShell({ companyName, email, multiCompany, children }: AppShellProps) {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const pageLabel = findNavLabel(pathname)

  return (
    <div className="min-h-screen bg-zinc-50">
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden border-r border-zinc-200 bg-white transition-[width] duration-200 md:block ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        <SidebarContent
          sections={NAV_SECTIONS}
          pathname={pathname}
          collapsed={collapsed}
          onNavigate={() => undefined}
          onToggle={() => setCollapsed((value) => !value)}
          toggleLabel={collapsed ? 'Expandir menú' : 'Contraer menú'}
          toggleIcon={collapsed ? ChevronsRight : ChevronsLeft}
        />
      </aside>

      {drawerOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Cerrar menú"
            className="absolute inset-0 bg-zinc-900/30"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-64 bg-white shadow-xl">
            <SidebarContent
              sections={NAV_SECTIONS}
              pathname={pathname}
              collapsed={false}
              onNavigate={() => setDrawerOpen(false)}
              onToggle={() => setDrawerOpen(false)}
              toggleLabel="Cerrar menú"
              toggleIcon={X}
            />
          </aside>
        </div>
      ) : null}

      <div className={`transition-[padding] duration-200 ${collapsed ? 'md:pl-16' : 'md:pl-60'}`}>
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-zinc-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex size-9 items-center justify-center rounded-lg text-zinc-700 hover:bg-zinc-100 md:hidden"
            aria-label="Abrir menú"
          >
            <Menu className="size-5" aria-hidden />
          </button>

          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate text-sm font-semibold text-zinc-900">{companyName}</p>
            {multiCompany ? (
              <Link
                href="/seleccionar-empresa"
                className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
              >
                <ArrowLeftRight className="size-3.5" aria-hidden />
                Cambiar
              </Link>
            ) : null}
          </div>

          <div className="ml-auto flex items-center gap-3">
            {pageLabel ? <span className="hidden text-sm text-zinc-500 sm:inline">{pageLabel}</span> : null}
            <UserMenu email={email} />
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  )
}

type SidebarContentProps = {
  sections: NavSection[]
  pathname: string
  collapsed: boolean
  onNavigate: () => void
  onToggle: () => void
  toggleLabel: string
  toggleIcon: typeof ChevronsLeft
}

function SidebarContent({
  sections,
  pathname,
  collapsed,
  onNavigate,
  onToggle,
  toggleLabel,
  toggleIcon: ToggleIcon,
}: SidebarContentProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center justify-between px-4">
        {collapsed ? null : <span className="text-sm font-semibold text-zinc-900">Alpha3Invoice</span>}
        <button
          type="button"
          onClick={onToggle}
          aria-label={toggleLabel}
          className="inline-flex size-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
        >
          <ToggleIcon className="size-4" aria-hidden />
        </button>
      </div>

      <nav aria-label="Principal" className="flex-1 space-y-5 overflow-y-auto px-2 pb-6">
        {sections.map((section) => (
          <div key={section.title ?? 'inicio'} className="space-y-1">
            {section.title && !collapsed ? (
              <p className="px-2.5 pb-1 text-xs font-medium text-zinc-500">{section.title}</p>
            ) : null}
            {section.items.map((item) => {
              const active = isNavItemActive(pathname, item)
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  title={collapsed ? item.label : undefined}
                  className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                    active ? 'bg-zinc-900 font-medium text-white' : 'text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900'
                  } ${collapsed ? 'justify-center' : ''}`}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {collapsed ? <span className="sr-only">{item.label}</span> : item.label}
                </Link>
              )
            })}
          </div>
        ))}
      </nav>
    </div>
  )
}

function UserMenu({ email }: { email: string }) {
  return (
    <details className="relative">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100 [&::-webkit-details-marker]:hidden">
        <span className="hidden max-w-48 truncate sm:inline">{email}</span>
        <span
          className="inline-flex size-7 items-center justify-center rounded-full bg-zinc-200 text-xs font-semibold text-zinc-700"
          aria-hidden
        >
          {email.charAt(0).toUpperCase()}
        </span>
      </summary>
      <div className="absolute right-0 z-30 mt-2 w-56 rounded-lg border border-zinc-200 bg-white p-1 shadow-lg">
        <p className="truncate px-2.5 py-2 text-xs text-zinc-500">{email}</p>
        <form action={signOut}>
          <button
            type="submit"
            className="w-full rounded-md px-2.5 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
          >
            Cerrar sesión
          </button>
        </form>
      </div>
    </details>
  )
}
