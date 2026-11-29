import { AuthCard } from '@/features/auth/components/auth-card'
import { RegisterForm } from '@/features/auth/components/register-form'

export const metadata = { title: 'Crear cuenta · Alpha3Invoice' }

export default function RegistroPage() {
  return (
    <AuthCard title="Crear cuenta" description="Usa el mismo email de tu cuenta actual de Alpha3Invoice.">
      <RegisterForm />
    </AuthCard>
  )
}
