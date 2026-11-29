import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { TENANT_COOKIE, TENANT_COOKIE_MAX_AGE } from '@/lib/tenant-cookie'

export type TenantRole = 'owner' | 'admin' | 'member'

export type TenantSummary = {
  id: string
  legal_name: string
  nif: string
  entity_type: string
}

export type Membership = {
  role: TenantRole
  tenant: TenantSummary
}

function toRole(value: string): TenantRole {
  if (value === 'owner' || value === 'admin') return value
  return 'member'
}

// Membresías activas del usuario actual. RLS limita las filas a las del propio usuario.
export const getMemberships = cache(async (): Promise<Membership[]> => {
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) return []

  const { data, error } = await supabase
    .from('tenant_members')
    .select('role, tenant:tenants!inner(id, legal_name, nif, entity_type)')
    .eq('user_id', userData.user.id)
    .eq('status', 'active')

  if (error) throw new Error(`No se pudieron cargar las empresas: ${error.message}`)

  return (data ?? []).flatMap((row) => {
    const tenant = Array.isArray(row.tenant) ? row.tenant[0] : row.tenant
    if (!tenant) return []
    return [
      {
        role: toRole(row.role),
        tenant: {
          id: tenant.id,
          legal_name: tenant.legal_name,
          nif: tenant.nif,
          entity_type: tenant.entity_type,
        },
      },
    ]
  })
})

// Empresa activa. La cookie es sólo una pista: se acepta únicamente si coincide con
// una membresía activa verificada en la base de datos. Sin cookie válida, si el usuario
// tiene exactamente una empresa, esa es la activa.
export const getActiveTenant = cache(async (): Promise<Membership | null> => {
  const memberships = await getMemberships()
  if (memberships.length === 0) return null

  const cookieStore = await cookies()
  const cookieId = cookieStore.get(TENANT_COOKIE)?.value
  if (cookieId) {
    const match = memberships.find((m) => m.tenant.id === cookieId)
    if (match) return match
  }

  return memberships.length === 1 ? memberships[0] : null
})

export async function setTenantCookie(tenantId: string) {
  const cookieStore = await cookies()
  cookieStore.set(TENANT_COOKIE, tenantId, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: TENANT_COOKIE_MAX_AGE,
  })
}

export async function clearTenantCookie() {
  const cookieStore = await cookies()
  cookieStore.delete(TENANT_COOKIE)
}
