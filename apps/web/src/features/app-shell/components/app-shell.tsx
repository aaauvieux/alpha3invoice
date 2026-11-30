'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronsLeft, ChevronsRight, LogOut, Menu, Monitor, Moon, Search, Sun } from 'lucide-react'
import { BrandMark, BrandWordmark } from '@/components/brand/brand'
import { FlashToast } from '@/components/flash-toast'
import { useTheme, type Theme } from '@/components/theme/theme-provider'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { signOut } from '@/features/auth/actions'
import { SIDEBAR_COOKIE } from '@/lib/sidebar'
import { cn } from '@/lib/utils'
import { NAV_SECTIONS, findNavLabel, isActivePath, type NavSection } from '../nav'
import { CommandPalette } from './command-palette'
import { TenantSwitcher, type CompanyOption } from './tenant-switcher'

type AppShellProps = {
  companyName: string
  email: string
  companies: CompanyOption[]
  activeId: string
  // Estado inicial del menú lateral (cookie leída en el servidor: sin salto de diseño).
  initialCollapsed: boolean
  // Gastos pendientes de revisar: se muestran como badge junto a "Gastos".
  pendingExpenses: number
  children: ReactNode
}

export function AppShell({ companyName, email, companies, activeId, initialCollapsed, pendingExpenses, children }: AppShellProps) {
  const pathname = usePathname()
  const badges: Record<string, number> = { '/gastos': pendingExpenses }
  const [collapsed, setCollapsed] = useState(initialCollapsed)
  const toggleCollapsed = () =>
    setCollapsed((value) => {
      const next = !value
      document.cookie = `${SIDEBAR_COOKIE}=${next ? '1' : '0'}; path=/; max-age=31536000; samesite=lax`
      return next
    })
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const pageLabel = findNavLabel(pathname)

  // Ctrl+K / Cmd+K abre la paleta desde cualquier pantalla.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setPaletteOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="min-h-screen bg-background">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 md:flex',
          collapsed ? 'w-16' : 'w-60'
        )}
      >
        <SidebarNav
          sections={NAV_SECTIONS}
          pathname={pathname}
          collapsed={collapsed}
          badges={badges}
          onNavigate={() => undefined}
          footer={
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'}
              className="text-slate-300 hover:bg-white/10 hover:text-white"
            >
              {collapsed ? <ChevronsRight aria-hidden /> : <ChevronsLeft aria-hidden />}
            </Button>
          }
        />
      </aside>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="w-72 gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground md:hidden">
          <SheetHeader className="sr-only">
            <SheetTitle>Menú principal</SheetTitle>
          </SheetHeader>
          <SidebarNav sections={NAV_SECTIONS} pathname={pathname} collapsed={false} badges={badges} onNavigate={() => setDrawerOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className={cn('transition-[padding] duration-200', collapsed ? 'md:pl-16' : 'md:pl-60')}>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-md focus:ring-2 focus:ring-ring">
        Saltar al contenido
      </a>
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-border bg-background/90 px-3 backdrop-blur sm:gap-3 sm:px-6">
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setDrawerOpen(true)} aria-label="Abrir menú">
            <Menu aria-hidden />
          </Button>

          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{pageLabel ?? companyName}</h2>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setPaletteOpen(true)}
            aria-label="Buscar y navegar (Ctrl K)"
            className="hidden text-muted-foreground sm:inline-flex"
          >
            <Search data-icon="inline-start" aria-hidden />
            Buscar
            <kbd className="num ml-2 rounded border border-border px-1.5 text-[11px] text-muted-foreground">⌘K</kbd>
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setPaletteOpen(true)} aria-label="Buscar" className="sm:hidden">
            <Search aria-hidden />
          </Button>

          <TenantSwitcher companies={companies} activeId={activeId} />
          <UserMenu email={email} />
        </header>

        <main id="contenido" tabIndex={-1} className="px-4 py-6 outline-none sm:px-6 lg:px-8">{children}</main>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      <Suspense fallback={null}>
        <FlashToast />
      </Suspense>
    </div>
  )
}

function UserMenu({ email }: { email: string }) {
  const { theme, setTheme } = useTheme()
  const formRef = useRef<HTMLFormElement>(null)
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="gap-2 px-2" aria-label="Menú de usuario">
            <span className="hidden max-w-40 truncate text-sm text-muted-foreground xl:inline">{email}</span>
            <span
              aria-hidden
              className="flex size-7 items-center justify-center rounded-full bg-brand-gradient text-xs font-semibold text-white"
            >
              {email.charAt(0).toUpperCase()}
            </span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{email}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Tema</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as Theme)}>
            <DropdownMenuRadioItem value="light">
              <Sun aria-hidden />
              Claro
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark">
              <Moon aria-hidden />
              Oscuro
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="system">
              <Monitor aria-hidden />
              Sistema
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => formRef.current?.requestSubmit()}>
            <LogOut aria-hidden />
            Cerrar sesión
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <form ref={formRef} action={signOut} className="hidden" />
    </>
  )
}

type SidebarNavProps = {
  sections: NavSection[]
  pathname: string
  collapsed: boolean
  onNavigate: () => void
  footer?: ReactNode
  // Contador por ruta (p. ej. gastos pendientes). Sin contador o con 0 no se muestra.
  badges?: Record<string, number>
}

// Navegación lateral. En modo colapsado sólo se ven iconos, cada uno con tooltip.
function SidebarNav({ sections, pathname, collapsed, onNavigate, footer, badges }: SidebarNavProps) {
  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-14 shrink-0 items-center gap-2.5 px-4', collapsed && 'justify-center px-0')}>
        <BrandMark height={collapsed ? 22 : 24} className="shrink-0" />
        {collapsed ? null : <span className="font-brand truncate text-sm font-semibold text-white">Alpha3Invoice</span>}
      </div>

      <nav aria-label="Principal" className="flex-1 space-y-5 overflow-y-auto px-2 pb-4" onKeyDown={moveFocusWithArrows}>
        {sections.map((section, index) => (
          <div key={section.title ?? 'inicio'} className={cn('space-y-1', index > 0 && 'border-t border-white/10 pt-4')}>
            {section.title && !collapsed ? (
              <p className="px-2.5 pb-1 text-xs font-medium text-slate-400">{section.title}</p>
            ) : null}
            {section.items.map((item) => {
              const active = isActivePath(pathname, item.href)
              const Icon = item.icon
              const badgeCount = badges?.[item.href] ?? 0
              const link = (
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  className={cn(
                    'relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                    active ? 'bg-white/10 font-medium text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white',
                    collapsed && 'justify-center px-0'
                  )}
                >
                  {active ? (
                    <span aria-hidden className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-brand-gradient" />
                  ) : null}
                  <Icon aria-hidden />
                  {collapsed ? null : item.label}
                  {badgeCount > 0 ? (
                    collapsed ? (
                      <span aria-hidden className="absolute right-1.5 top-1.5 size-2 rounded-full bg-amber-400" />
                    ) : (
                      <span className="num ml-auto rounded-full bg-amber-400 px-1.5 text-xs font-semibold text-slate-900" aria-label={`${badgeCount} pendientes`}>
                        {badgeCount}
                      </span>
                    )
                  ) : null}
                </Link>
              )
              if (!collapsed) return <div key={item.href}>{link}</div>
              return (
                <Tooltip key={item.href}>
                  <TooltipTrigger asChild>{link}</TooltipTrigger>
                  <TooltipContent side="right">{item.label}</TooltipContent>
                </Tooltip>
              )
            })}
          </div>
        ))}
      </nav>

      <div
        className={cn(
          'flex shrink-0 items-center gap-2 border-t border-sidebar-border px-4 py-3',
          collapsed ? 'justify-center px-2' : 'justify-between'
        )}
      >
        {collapsed ? null : (
          <p className="flex items-center gap-2 text-xs text-slate-400">
            by
            <BrandWordmark tone="white" height={12} />
          </p>
        )}
        {footer}
      </div>
    </div>
  )
}

// Flechas, Inicio y Fin mueven el foco entre los enlaces del menú (navegación con teclado).
function moveFocusWithArrows(event: React.KeyboardEvent<HTMLElement>) {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
  const links = Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>('a[href]'))
  if (links.length === 0) return
  const current = links.indexOf(document.activeElement as HTMLAnchorElement)
  let next = current
  if (event.key === 'ArrowDown') next = current < 0 ? 0 : (current + 1) % links.length
  if (event.key === 'ArrowUp') next = current <= 0 ? links.length - 1 : current - 1
  if (event.key === 'Home') next = 0
  if (event.key === 'End') next = links.length - 1
  event.preventDefault()
  links[next]?.focus()
}
