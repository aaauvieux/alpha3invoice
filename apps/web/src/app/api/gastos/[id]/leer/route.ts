import { NextResponse } from 'next/server'
import * as z from 'zod'
import { getActiveTenant } from '@/lib/tenant'
import { readExpenseForTenant } from '@/features/expenses/reading'

// La lectura con IA puede tardar hasta ~75 s por intento: se da margen de 120 s.
// 120 s cabe en cualquier plan de Vercel (Hobby: máximo 300 s; Pro: 800 s).
export const maxDuration = 120

type Context = { params: Promise<{ id: string }> }

function json(body: { ok: false; error: string }, status: number) {
  return NextResponse.json(body, { status, headers: { 'cache-control': 'no-store' } })
}

export async function POST(request: Request, { params }: Context) {
  // Sesión por cookies: solo se aceptan peticiones del mismo origen (defensa frente a CSRF).
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) return json({ ok: false, error: 'Petición no permitida.' }, 403)

  const { id } = await params
  if (!z.uuid().safeParse(id).success) return json({ ok: false, error: 'Gasto no válido.' }, 400)

  const active = await getActiveTenant()
  if (!active) return json({ ok: false, error: 'Tu sesión ha caducado. Vuelve a entrar e inténtalo de nuevo.' }, 401)

  const outcome = await readExpenseForTenant(active.tenant.id, id)
  return NextResponse.json(outcome, { status: outcome.ok ? 200 : 422, headers: { 'cache-control': 'no-store' } })
}
