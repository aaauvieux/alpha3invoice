import { RouteNotFound } from '@/components/route-message'

export default function AuthNotFound() {
  return <RouteNotFound backHref="/login" backLabel="Ir a iniciar sesión" />
}
