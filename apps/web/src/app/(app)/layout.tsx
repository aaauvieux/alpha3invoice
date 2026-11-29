import { Suspense, type ReactNode } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { AppShell } from '@/features/app-shell/components/app-shell'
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

  const [memberships, supabase] = await Promise.all([getMemberships(), createClient()])
  const { data: userData } = await supabase.auth.getUser()

  return (
    <AppShell
      companyName={active.tenant.legal_name}
      email={userData.user?.email ?? ''}
      multiCompany={memberships.length > 1}
    >
      {children}
    </AppShell>
  )
}
