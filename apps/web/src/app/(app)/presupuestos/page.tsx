import { Suspense } from 'react'
import { connection } from 'next/server'
import { DocumentListView } from '@/features/documents/list-view'

export const metadata = { title: 'Presupuestos · Alpha3Invoice' }

type SearchParams = Promise<{ q?: string; page?: string; tab?: string }>

export default function PresupuestosPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <Presupuestos searchParams={searchParams} />
    </Suspense>
  )
}

async function Presupuestos({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const raw = await searchParams
  return (
    <DocumentListView
      kind="quote"
      raw={raw}
      basePath="/presupuestos"
      newLabel="Nuevo presupuesto"
      description="Caducan a su fecha de validez."
      facturable={false}
    />
  )
}
