import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/proxy'
import { TENANT_COOKIE, TENANT_COOKIE_MAX_AGE } from '@/lib/tenant-cookie'

// Rutas que no exigen sesión.
const PUBLIC_PATHS = new Set(['/login', '/registro', '/recuperar', '/nueva-contrasena'])
// Rutas que un usuario ya autenticado no debe ver.
const GUEST_ONLY_PATHS = new Set(['/login', '/registro'])

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const { response, isAuthenticated, supabase } = await updateSession(request)

  const isPublic = PUBLIC_PATHS.has(pathname) || pathname.startsWith('/auth/')

  if (!isAuthenticated && !isPublic) {
    const url = new URL('/login', request.url)
    url.searchParams.set('next', pathname + search)
    return NextResponse.redirect(url)
  }

  if (isAuthenticated && GUEST_ONLY_PATHS.has(pathname)) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  // Si el usuario tiene exactamente una empresa activa y aún no hay cookie, la fijamos.
  // Sólo el proxy puede escribir cookies antes de renderizar. Página y layout
  // comprueban la membresía de todos modos (getActiveTenant).
  if (isAuthenticated && !isPublic && !request.cookies.has(TENANT_COOKIE)) {
    const { data } = await supabase
      .from('tenant_members')
      .select('tenant_id')
      .eq('status', 'active')
    if (data?.length === 1) {
      response.cookies.set(TENANT_COOKIE, data[0].tenant_id, {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        maxAge: TENANT_COOKIE_MAX_AGE,
      })
    }
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
