'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import * as z from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getActiveTenant } from '@/lib/tenant'
import { supplierSchema, type SupplierInput } from './schema'
import { fieldErrorsOf } from '../customers/schema'

export type SupplierFormState = {
  error?: string
  fieldErrors?: Record<string, string[]>
  values?: Record<string, string>
  success?: string
} | null

const FORM_FIELDS = [
  'legal_name',
  'nif',
  'country_code',
  'country',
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

const idSchema = z.uuid({ error: 'Proveedor no válido.' })

function readForm(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {}
  for (const field of FORM_FIELDS) values[field] = String(formData.get(field) ?? '')
  return values
}

// tenant_id sólo sale de la sesión del servidor, nunca del formulario.
async function requireTenantId(): Promise<string> {
  const active = await getActiveTenant()
  if (!active) redirect('/')
  return active.tenant.id
}

function revalidateSuppliers(id?: string) {
  revalidatePath('/proveedores')
  if (id) revalidatePath(`/proveedores/${id}`)
}

// Errores de Postgres a mensajes para el usuario.
function mapDbError(code: string | undefined): { error: string; field?: 'nif' } {
  if (code === '23505') return { error: 'Ya existe un proveedor con ese NIF', field: 'nif' }
  if (code === '23503') {
    return { error: 'No se puede eliminar: el proveedor tiene gastos asociados. Desactívalo en su lugar.' }
  }
  return { error: 'No se pudo guardar el proveedor. Inténtalo de nuevo.' }
}

function toDbRow(input: SupplierInput) {
  return {
    legal_name: input.legal_name,
    nif: input.nif,
    country_code: input.country_code,
    country: input.country,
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

export async function createSupplier(_prev: SupplierFormState, formData: FormData): Promise<SupplierFormState> {
  const values = readForm(formData)
  const parsed = supplierSchema.safeParse(values)
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error), values }

  const tenantId = await requireTenantId()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('suppliers')
    .insert({ ...toDbRow(parsed.data), tenant_id: tenantId })
    .select('id')
    .single()

  if (error || !data) {
    const mapped = mapDbError(error?.code)
    return { error: mapped.error, fieldErrors: mapped.field ? { [mapped.field]: [mapped.error] } : undefined, values }
  }

  revalidateSuppliers(data.id)
  redirect(`/proveedores/${data.id}?flash=proveedor-creado`)
}

export async function updateSupplier(_prev: SupplierFormState, formData: FormData): Promise<SupplierFormState> {
  const values = readForm(formData)
  const idParsed = idSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'Proveedor no válido.', values }

  const parsed = supplierSchema.safeParse(values)
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error), values }

  const tenantId = await requireTenantId()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('suppliers')
    .update({ ...toDbRow(parsed.data), updated_at: new Date().toISOString() })
    .eq('id', idParsed.data)
    .eq('tenant_id', tenantId)
    .select('id')
    .maybeSingle()

  if (error) {
    const mapped = mapDbError(error.code)
    return { error: mapped.error, fieldErrors: mapped.field ? { [mapped.field]: [mapped.error] } : undefined, values }
  }
  if (!data) return { error: 'El proveedor no existe o no tienes acceso.', values }

  revalidateSuppliers(data.id)
  redirect(`/proveedores/${data.id}?flash=proveedor-guardado`)
}

export async function toggleSupplierActive(formData: FormData) {
  const idParsed = idSchema.safeParse(formData.get('id'))
  if (!idParsed.success) redirect('/proveedores')

  const tenantId = await requireTenantId()
  const supabase = await createClient()
  const { data: current } = await supabase
    .from('suppliers')
    .select('active')
    .eq('id', idParsed.data)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (!current) redirect('/proveedores')

  const next = !current.active
  const { error } = await supabase
    .from('suppliers')
    .update({ active: next, updated_at: new Date().toISOString() })
    .eq('id', idParsed.data)
    .eq('tenant_id', tenantId)
  if (error) redirect(`/proveedores/${idParsed.data}?flash=proveedor-estado-error`)

  revalidateSuppliers(idParsed.data)
  redirect(`/proveedores/${idParsed.data}?flash=proveedor-${next ? 'activado' : 'desactivado'}`)
}

export async function deleteSupplier(_prev: SupplierFormState, formData: FormData): Promise<SupplierFormState> {
  const idParsed = idSchema.safeParse(formData.get('id'))
  if (!idParsed.success) return { error: 'Proveedor no válido.' }

  const tenantId = await requireTenantId()
  const supabase = await createClient()
  const { error } = await supabase.from('suppliers').delete().eq('id', idParsed.data).eq('tenant_id', tenantId)
  if (error) return { error: mapDbError(error.code).error }

  revalidateSuppliers()
  redirect('/proveedores?flash=proveedor-eliminado')
}
