import { Suspense } from 'react'
import { connection } from 'next/server'
import { DocumentDetailView } from '@/features/documents/detail-view'

export const metadata = { title: 'Presupuesto · Alpha3Invoice' }

type Params = Promise<{ id: string }>

export default function PresupuestoPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={null}>
      <PresupuestoDetail params={params} />
    </Suspense>
  )
}

async function PresupuestoDetail({ params }: { params: Params }) {
  await connection()
  const { id } = await params
  return <DocumentDetailView id={id} allowed={['quote']} />
}
