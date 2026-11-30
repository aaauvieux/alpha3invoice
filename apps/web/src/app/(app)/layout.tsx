import { Suspense, type ReactNode } from 'react'
import { connection } from 'next/server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { AppShell } from '@/features/app-shell/components/app-shell'
import { countPendingExpenses } from '@/features/expenses/queries'
import { SIDEBAR_COOKIE } from '@/lib/sidebar'
import { createClient } from '@/lib/supabase/server'
import { getActiveTenant, getMemberships } from '@/lib/tenant'

// Todas las rutas de la app requieren una empresa activa verificada.
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-50" />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  )
}

async function AuthenticatedShell({ children }: { children: ReactNode }) {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')

  const [memberships, supabase, pendingExpenses] = await Promise.all([getMemberships(), createClient(), countPendingExpenses(active.tenant.id)])
  const { data: userData } = await supabase.auth.getUser()
  const initialCollapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === '1'

  return (
    <AppShell
      companyName={active.tenant.legal_name}
      email={userData.user?.email ?? ''}
      companies={memberships.map((m) => ({ id: m.tenant.id, legalName: m.tenant.legal_name, nif: m.tenant.nif }))}
      activeId={active.tenant.id}
      initialCollapsed={initialCollapsed}
      pendingExpenses={pendingExpenses}
    >
      {children}
    </AppShell>
  )
}
