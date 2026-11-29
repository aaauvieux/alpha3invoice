import { Suspense } from 'react'
import { AuthCard } from '@/features/auth/components/auth-card'
import { LoginForm } from '@/features/auth/components/login-form'
import { safeNext } from '@/lib/safe-next'

export const metadata = { title: 'Entrar · Alpha3Invoice' }

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>
}) {
  return (
    <Suspense fallback={null}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  )
}

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>
}) {
  const params = await searchParams
  return (
    <AuthCard title="Entrar" description="Accede con tu email y contraseña.">
      <LoginForm next={safeNext(params.next)} initialError={params.error} />
    </AuthCard>
  )
}
