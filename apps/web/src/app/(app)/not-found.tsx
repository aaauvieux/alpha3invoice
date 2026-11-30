import { RouteNotFound } from '@/components/route-message'

export default function AppNotFound() {
  return <RouteNotFound backHref="/dashboard" backLabel="Volver al inicio" />
}
