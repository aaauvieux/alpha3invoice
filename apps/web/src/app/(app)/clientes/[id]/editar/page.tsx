import { Suspense } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ChevronLeft } from 'lucide-react'
import * as z from 'zod'
import { CustomerForm } from '@/features/customers/components/customer-form'
import { getCustomer } from '@/features/customers/queries'
import { toFormDefaults } from '@/features/customers/form-defaults'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Editar cliente · Alpha3Invoice' }

export default function EditarClientePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <EditarCliente params={params} />
    </Suspense>
  )
}

async function EditarCliente({ params }: { params: Promise<{ id: string }> }) {
  await connection()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()

  const active = await getActiveTenant()
  if (!active) redirect('/')

  const customer = await getCustomer(active.tenant.id, id)
  if (!customer) notFound()

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <Link href={`/clientes/${customer.id}`} className="inline-flex items-center gap-1 text-sm text-zinc-600 hover:text-zinc-900">
          <ChevronLeft className="size-4" aria-hidden />
          {customer.legal_name}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Editar cliente</h1>
      </div>
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <CustomerForm mode="edit" id={customer.id} defaults={toFormDefaults(customer)} />
      </div>
    </div>
  )
}
