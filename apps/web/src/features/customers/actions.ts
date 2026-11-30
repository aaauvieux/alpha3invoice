'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import * as z from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getActiveTenant } from '@/lib/tenant'
import { customerSchema, fieldErrorsOf, type CustomerInput } from './schema'

export type CustomerFormState = {
  error?: string
  fieldErrors?: Record<string, string[]>
  values?: Record<string, string>
} | null

const FORM_FIELDS = [
  'legal_name',
  'country_code',
  'country',
  'nif',
  'address_line',
  'city',
  'postal_code',
  'province',
  'email',
  'phone',
  'iban',
  'payment_terms',
  'payment_terms_custom',
  'notes',
] as const

const idSchema = z.uuid({ error: 'Cliente no válido.' })

function readForm(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {}
  for (const field of FORM_FIELDS) {
    values[field] = String(formData.get(field) ?? '')
  }
  return values
}

// tenant_id sólo sale de la sesión del servidor, nunca del formulario.
async function requireTenantId(): Promise<string> {
  const active = await getActiveTenant()
  if (!active) redirect('/')
  return active.tenant.id
}

function revalidateCustomers(id?: string) {
  revalidatePath('/clientes')
  if (id) revalidatePath(`/clientes/${id}`)
}

// Traduce errores de Postgres/PostgREST a mensajes para el usuario.
function mapDbError(code: string | undefined): { error: string; field?: 'nif' } {
  if (code === '23505') return { error: 'Ya existe un cliente con ese NIF', field: 'nif' }
  if (code === '23503') {
    return {
      error: 'No se puede eliminar: el cliente tiene documentos o cobros. Desactívalo en su lugar.',
    }
  }
  return { error: 'No se pudo guardar el cliente. Inténtalo de nuevo.' }
}

function toDbRow(input: CustomerInput) {
  return {
    legal_name: input.legal_name,
    country_code: input.country_code,
    country: input.country,
    nif: input.nif,
    address_line: input.address_line,
    city: input.city,
    postal_code: input.postal_code,
    province: input.province,
    email: input.email,
    phone: input.phone,
    iban: input.iban,
    payment_terms_days: input.payment_terms_days,
    notes: input.notes,
  }
}

export async function createCustomer(
  _prev: CustomerFormState,
  formData: FormData
): Promise<CustomerFormState> {
  const values = readForm(formData)
  const parsed = customerSchema.safeParse(values)
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsOf(parsed.error), values }
  }

  const tenantId = await requireTenantId()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('customers')
    .insert({ ...toDbRow(parsed.data), tenant_id: tenantId })
    .select('id')
    .single()

  if (error || !data) {
    const mapped = mapDbError(error?.code)
    return {
      error: mapped.error,
      fieldErrors: mapped.field ? { [mapped.field]: [mapped.error] } : undefined,
      values,
    }
  }

  revalidateCustomers(data.id)
  redirect(`/clientes/${data.id}?flash=cliente-creado`)
}

export async function updateCustomer(
  _prev: CustomerFormState,
  formData: FormData
): Promise<CustomerFormState> {
  const values = readForm(formData)
  const idParsed = idSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'Cliente no válido.', values }

  const parsed = customerSchema.safeParse(values)
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsOf(parsed.error), values }
  }

  const tenantId = await requireTenantId()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('customers')
    .update({ ...toDbRow(parsed.data), updated_at: new Date().toISOString() })
    .eq('id', idParsed.data)
    .eq('tenant_id', tenantId)
    .select('id')
    .maybeSingle()

  if (error) {
    const mapped = mapDbError(error.code)
    return {
      error: mapped.error,
      fieldErrors: mapped.field ? { [mapped.field]: [mapped.error] } : undefined,
      values,
    }
  }
  if (!data) return { error: 'El cliente no existe o no tienes acceso.', values }

  revalidateCustomers(data.id)
  redirect(`/clientes/${data.id}?flash=cliente-guardado`)
}

export async function toggleCustomerActive(formData: FormData) {
  const idParsed = idSchema.safeParse(formData.get('id'))
  if (!idParsed.success) redirect('/clientes')

  const tenantId = await requireTenantId()
  const supabase = await createClient()

  const { data: current } = await supabase
    .from('customers')
    .select('active')
    .eq('id', idParsed.data)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!current) redirect('/clientes')

  const next = !current.active
  const { error } = await supabase
    .from('customers')
    .update({ active: next, updated_at: new Date().toISOString() })
    .eq('id', idParsed.data)
    .eq('tenant_id', tenantId)
  if (error) redirect(`/clientes/${idParsed.data}?flash=cliente-estado-error`)

  revalidateCustomers(idParsed.data)
  redirect(`/clientes/${idParsed.data}?flash=cliente-${next ? 'activado' : 'desactivado'}`)
}

export async function deleteCustomer(
  _prev: CustomerFormState,
  formData: FormData
): Promise<CustomerFormState> {
  const idParsed = idSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'Cliente no válido.' }

  const tenantId = await requireTenantId()
  const supabase = await createClient()
  const { error } = await supabase
    .from('customers')
    .delete()
    .eq('id', idParsed.data)
    .eq('tenant_id', tenantId)

  if (error) return { error: mapDbError(error.code).error }

  revalidateCustomers()
  redirect('/clientes?flash=cliente-eliminado')
}
