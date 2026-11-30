import { Suspense } from 'react'
import { connection } from 'next/server'
import { NewDocumentView } from '@/features/documents/new-view'

export const metadata = { title: 'Nueva factura · Alpha3Invoice' }

// ?tipo=F2 abre la editora con factura simplificada preseleccionada (botón "Nueva factura simplificada").
export default function NuevaFacturaPage({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  return (
    <Suspense fallback={null}>
      <NuevaFactura searchParams={searchParams} />
    </Suspense>
  )
}

async function NuevaFactura({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  await connection()
  const { tipo } = await searchParams
  return <NewDocumentView kind="invoice" invoiceType={tipo === 'F2' ? 'F2' : 'F1'} />
}
