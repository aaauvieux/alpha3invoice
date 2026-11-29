import { AuthCard } from '@/features/auth/components/auth-card'
import { RecoverForm } from '@/features/auth/components/recover-form'

export const metadata = { title: 'Recuperar contraseña · Alpha3Invoice' }

export default function RecuperarPage() {
  return (
    <AuthCard title="Recuperar contraseña" description="Te enviaremos un enlace para elegir una nueva.">
      <RecoverForm />
    </AuthCard>
  )
}
