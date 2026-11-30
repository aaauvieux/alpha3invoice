'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import * as z from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getActiveTenant } from '@/lib/tenant'
import { companySchemaFor } from './schema'

export type CompanyState = {
  error?: string
  success?: string
  fieldErrors?: Record<string, string[]>
  values?: Record<string, string>
} | null

const FORM_FIELDS = [
  'legal_name',
  'trade_name',
  'nif',
  'entity_type',
  'default_irpf_rate',
  'address_line',
  'postal_code',
  'city',
  'province',
  'country',
  'phone',
  'email',
] as const

// Sólo propietario y administrador editan los datos de la empresa.
const MEMBER_ERROR = 'Solo el propietario o un administrador puede cambiar los datos de la empresa.'

// Traduce errores de Postgres a mensajes para el usuario.
function mapDbError(code: string | undefined): { error: string; field?: 'nif' } {
  if (code === '23505') return { error: 'Ya existe una empresa con ese NIF', field: 'nif' }
  return { error: 'No se pudieron guardar los datos. Inténtalo de nuevo.' }
}

export async function saveCompany(_prev: CompanyState, formData: FormData): Promise<CompanyState> {
  const active = await getActiveTenant()
  if (!active) redirect('/')
  if (active.role === 'member') return { error: MEMBER_ERROR }
  const tenantId = active.tenant.id

  const values: Record<string, string> = {}
  for (const field of FORM_FIELDS) values[field] = String(formData.get(field) ?? '')

  const supabase = await createClient()
  const { data: current, error: readError } = await supabase.from('tenants').select('country_code').eq('id', tenantId).single()
  if (readError || !current) return { error: 'No se pudo leer la empresa. Inténtalo de nuevo.', values }

  const parsed = companySchemaFor(current.country_code).safeParse(values)
  if (!parsed.success) {
    const { fieldErrors } = z.flattenError(parsed.error)
    return { fieldErrors: Object.fromEntries(Object.entries(fieldErrors).map(([k, v]) => [k, (v ?? []) as string[]])), values }
  }

  const { error } = await supabase
    .from('tenants')
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq('id', tenantId)
  if (error) {
    const mapped = mapDbError(error.code)
    return { error: mapped.error, fieldErrors: mapped.field ? { [mapped.field]: [mapped.error] } : undefined, values }
  }

  revalidatePath('/configuracion/empresa')
  revalidatePath('/dashboard')
  return { success: 'Datos de la empresa guardados.' }
}
