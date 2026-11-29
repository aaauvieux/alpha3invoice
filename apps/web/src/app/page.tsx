import type React from 'react'
import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { getActiveTenant, getMemberships } from '@/lib/tenant'
import { createClient } from '@/lib/supabase/server'

// Decide a dónde va el usuario según sus empresas. El proxy ya exige sesión.
export default function RootPage() {
  return (
    <Suspense fallback={null}>
      <RootRouter />
    </Suspense>
  )
}

async function RootRouter(): Promise<React.ReactNode> {
  await connection()
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) redirect('/login')

  const memberships = await getMemberships()
  if (memberships.length === 0) redirect('/onboarding')

  const active = await getActiveTenant()
  if (active) redirect('/dashboard')

  redirect('/seleccionar-empresa')
}
