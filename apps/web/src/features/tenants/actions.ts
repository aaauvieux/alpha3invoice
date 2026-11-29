'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMemberships, setTenantCookie } from '@/lib/tenant'
import { normalizeFiscalId } from '@/lib/validators/nif'
import { onboardingSchema, tenantIdSchema } from '@/lib/validators/schemas'
import type { FormState } from '@/features/auth/state'

export async function selectTenant(formData: FormData) {
  const parsed = tenantIdSchema.safeParse(formData.get('tenantId'))
  if (!parsed.success) redirect('/seleccionar-empresa')

  // Sólo se acepta una empresa de la que el usuario es miembro activo.
  const memberships = await getMemberships()
  const allowed = memberships.some((m) => m.tenant.id === parsed.data)
  if (!allowed) redirect('/seleccionar-empresa')

  await setTenantCookie(parsed.data)
  redirect('/dashboard')
}

export async function createTenant(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = onboardingSchema.safeParse({
    legal_name: formData.get('legal_name'),
    nif: formData.get('nif'),
    entity_type: formData.get('entity_type'),
  })
  if (!parsed.success) {
    return { fieldErrors: parsed.error.issues.reduce<Record<string, string[]>>((acc, issue) => {
      const key = String(issue.path[0] ?? 'form')
      acc[key] = [...(acc[key] ?? []), issue.message]
      return acc
    }, {}) }
  }

  const supabase = await createClient()
  const { data: tenantId, error } = await supabase.rpc('create_tenant', {
    p_legal_name: parsed.data.legal_name,
    p_nif: normalizeFiscalId(parsed.data.nif),
    p_entity_type: parsed.data.entity_type,
  })

  if (error) {
    // 23505 = unique_violation (NIF duplicado).
    if (error.code === '23505') {
      return { error: 'Ya existe una empresa con ese NIF.' }
    }
    return { error: 'No se pudo crear la empresa. Inténtalo de nuevo.' }
  }

  await setTenantCookie(tenantId)
  redirect('/dashboard')
}
