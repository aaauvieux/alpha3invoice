import { Suspense } from 'react'
import { connection } from 'next/server'
import { DocumentListView } from '@/features/documents/list-view'

export const metadata = { title: 'Albaranes · Alpha3Invoice' }

type SearchParams = Promise<{ q?: string; page?: string; tab?: string }>

export default function AlbaranesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <Albaranes searchParams={searchParams} />
    </Suspense>
  )
}

async function Albaranes({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const raw = await searchParams
  return (
    <DocumentListView
      kind="delivery_note"
      raw={raw}
      basePath="/albaranes"
      newLabel="Nuevo albarán"
      description="Selecciona albaranes pendientes del mismo cliente para facturarlos juntos."
      facturable
    />
  )
}
