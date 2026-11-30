'use client'

import { RouteError } from '@/components/route-message'

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteError error={error} reset={reset} backHref="/dashboard" />
}
