import { AuthCard } from '@/features/auth/components/auth-card'
import { NewPasswordForm } from '@/features/auth/components/new-password-form'

export const metadata = { title: 'Nueva contraseña · Alpha3Invoice' }

export default function NuevaContrasenaPage() {
  return (
    <AuthCard title="Nueva contraseña" description="Elige una contraseña para tu cuenta.">
      <NewPasswordForm />
    </AuthCard>
  )
}
