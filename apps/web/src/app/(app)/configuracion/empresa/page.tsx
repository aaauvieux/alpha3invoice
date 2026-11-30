import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { PageHeader } from '@/components/page-header'
import { CompanyForm } from '@/features/company/components/company-form'
import { listTaxRates } from '@/features/documents/queries'
import { createClient } from '@/lib/supabase/server'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Empresa · Configuración · Alpha3Invoice' }

export default function EmpresaPage() {
  return (
    <Suspense fallback={null}>
      <Empresa />
    </Suspense>
  )
}

async function Empresa() {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const supabase = await createClient()
  const [{ data: tenant, error }, irpf] = await Promise.all([
    supabase
      .from('tenants')
      .select('legal_name, trade_name, nif, entity_type, default_irpf_rate, address_line, postal_code, city, province, country, phone, email')
      .eq('id', active.tenant.id)
      .single(),
    listTaxRates('irpf'),
  ])
  if (error || !tenant) throw new Error('No se pudo cargar la empresa.')

  const defaults = {
    legal_name: tenant.legal_name,
    trade_name: tenant.trade_name ?? '',
    nif: tenant.nif,
    entity_type: tenant.entity_type,
    default_irpf_rate: tenant.default_irpf_rate ? String(Number(tenant.default_irpf_rate)) : '',
    address_line: tenant.address_line ?? '',
    postal_code: tenant.postal_code ?? '',
    city: tenant.city ?? '',
    province: tenant.province ?? '',
    country: tenant.country ?? '',
    phone: tenant.phone ?? '',
    email: tenant.email ?? '',
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Datos de la empresa" description="Razón social, NIF y dirección que aparecen en tus documentos." />
      <CompanyForm
        defaults={defaults}
        initialNif={tenant.nif}
        irpfRates={irpf.map((rate) => ({ id: rate.id, label: rate.label, rate: Number(rate.rate) }))}
        canEdit={active.role !== 'member'}
      />
    </div>
  )
}
