import { Suspense } from 'react'
import { connection } from 'next/server'
import { Building2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { selectTenant } from '@/features/tenants/actions'
import { getMemberships } from '@/lib/tenant'

export const metadata = { title: 'Seleccionar empresa · Alpha3Invoice' }

export default function SeleccionarEmpresaPage() {
  return (
    <Suspense fallback={null}>
      <CompanyList />
    </Suspense>
  )
}

const ROLE_LABELS = { owner: 'Propietario', admin: 'Administrador', member: 'Miembro' } as const

async function CompanyList() {
  await connection()
  const memberships = await getMemberships()

  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-12">
      <div className="mx-auto w-full max-w-xl space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Elige una empresa</h1>
          <p className="text-sm text-zinc-500">Trabajarás con los datos de la empresa seleccionada.</p>
        </header>

        <ul className="space-y-3">
          {memberships.map(({ tenant, role }) => (
            <li key={tenant.id}>
              <Card className="flex items-center gap-4 p-4">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600">
                  <Building2 className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-zinc-900">{tenant.legal_name}</p>
                  <p className="text-sm text-zinc-500">
                    NIF {tenant.nif} · {ROLE_LABELS[role]}
                  </p>
                </div>
                <form action={selectTenant}>
                  <input type="hidden" name="tenantId" value={tenant.id} />
                  <button
                    type="submit"
                    className="rounded-lg bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-zinc-800"
                  >
                    Entrar
                  </button>
                </form>
              </Card>
            </li>
          ))}
        </ul>

        {memberships.length === 0 ? (
          <p className="text-sm text-zinc-600">No tienes empresas activas. Crea una para empezar.</p>
        ) : null}
      </div>
    </main>
  )
}
