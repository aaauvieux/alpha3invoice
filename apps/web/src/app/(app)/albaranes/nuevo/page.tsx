import { Suspense } from 'react'
import { connection } from 'next/server'
import { NewDocumentView } from '@/features/documents/new-view'

export const metadata = { title: 'Nuevo albarán · Alpha3Invoice' }

export default function NuevoAlbaranPage() {
  return (
    <Suspense fallback={null}>
      <NuevoAlbaran />
    </Suspense>
  )
}

async function NuevoAlbaran() {
  await connection()
  return <NewDocumentView kind="delivery_note" />
}
