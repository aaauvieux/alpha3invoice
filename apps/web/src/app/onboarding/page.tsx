import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { AuthCard } from '@/features/auth/components/auth-card'
import { OnboardingForm } from '@/features/tenants/components/onboarding-form'
import { getMemberships } from '@/lib/tenant'

export const metadata = { title: 'Crear empresa · Alpha3Invoice' }

export default function OnboardingPage() {
  return (
    <Suspense fallback={null}>
      <OnboardingGate />
    </Suspense>
  )
}

async function OnboardingGate() {
  await connection()
  // Si ya tiene alguna empresa activa, no hay nada que crear aquí.
  const memberships = await getMemberships()
  if (memberships.length > 0) redirect('/')

  return (
    <AuthCard title="Crear empresa" description="Necesitamos los datos fiscales para emitir tus documentos.">
      <OnboardingForm />
    </AuthCard>
  )
}
