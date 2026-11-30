import { Suspense } from 'react'
import { connection } from 'next/server'
import { DocumentDetailView } from '@/features/documents/detail-view'

export const metadata = { title: 'Factura · Alpha3Invoice' }

type Params = Promise<{ id: string }>

// Factura o rectificativa (ambas viven en /facturas).
export default function FacturaPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={null}>
      <FacturaDetail params={params} />
    </Suspense>
  )
}

async function FacturaDetail({ params }: { params: Params }) {
  await connection()
  const { id } = await params
  return <DocumentDetailView id={id} allowed={['invoice', 'credit_note']} />
}
