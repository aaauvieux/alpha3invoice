import { Suspense } from 'react'
import { connection } from 'next/server'
import { DocumentDetailView } from '@/features/documents/detail-view'

export const metadata = { title: 'Albarán · Alpha3Invoice' }

type Params = Promise<{ id: string }>

export default function AlbaranPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={null}>
      <AlbaranDetail params={params} />
    </Suspense>
  )
}

async function AlbaranDetail({ params }: { params: Params }) {
  await connection()
  const { id } = await params
  return <DocumentDetailView id={id} allowed={['delivery_note']} />
}
