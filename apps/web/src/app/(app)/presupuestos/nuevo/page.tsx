import { Suspense } from 'react'
import { connection } from 'next/server'
import { NewDocumentView } from '@/features/documents/new-view'

export const metadata = { title: 'Nuevo presupuesto · Alpha3Invoice' }

export default function NuevoPresupuestoPage() {
  return (
    <Suspense fallback={null}>
      <NuevoPresupuesto />
    </Suspense>
  )
}

async function NuevoPresupuesto() {
  await connection()
  return <NewDocumentView kind="quote" />
}
