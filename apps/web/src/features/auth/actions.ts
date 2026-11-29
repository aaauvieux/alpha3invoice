'use server'

import { redirect } from 'next/navigation'
import type { AuthError } from '@supabase/supabase-js'
import * as z from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getOrigin } from '@/lib/origin'
import { safeNext } from '@/lib/safe-next'
import { clearTenantCookie } from '@/lib/tenant'
import {
  loginSchema,
  newPasswordSchema,
  recoverSchema,
  registerSchema,
} from '@/lib/validators/schemas'
import type { FormState } from './state'

function fieldErrorsOf(error: z.ZodError) {
  return z.flattenError(error).fieldErrors
}

function mapLoginError(error: AuthError): string {
  if (error.code === 'invalid_credentials') return 'Email o contraseña incorrectos.'
  if (error.code === 'email_not_confirmed') {
    return 'Debes confirmar tu email antes de entrar. Revisa tu bandeja de entrada.'
  }
  if (error.code === 'over_request_rate_limit') return 'Demasiados intentos. Espera un momento.'
  return 'No se pudo iniciar sesión. Inténtalo de nuevo.'
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    next: formData.get('next') ?? undefined,
  })
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error) }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  })
  if (error) return { error: mapLoginError(error) }

  redirect(safeNext(parsed.data.next))
}

export async function register(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    repeatPassword: formData.get('repeatPassword'),
  })
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error) }

  const origin = await getOrigin()
  const supabase = await createClient()
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/`,
    },
  })

  if (error) {
    if (error.code === 'user_already_exists') {
      return { error: 'Ya existe una cuenta con este email. Inicia sesión o recupera tu contraseña.' }
    }
    if (error.code === 'over_email_send_rate_limit') {
      return { error: 'Has solicitado demasiados emails. Espera unos minutos.' }
    }
    return { error: 'No se pudo crear la cuenta. Inténtalo de nuevo.' }
  }

  return {
    success: true,
    message: 'Revisa tu email para confirmar la cuenta.',
  }
}

export async function recoverPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = recoverSchema.safeParse({ email: formData.get('email') })
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error) }

  const origin = await getOrigin()
  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/callback?next=/nueva-contrasena`,
  })

  if (error && error.code === 'over_email_send_rate_limit') {
    return { error: 'Has solicitado demasiados emails. Espera unos minutos.' }
  }

  // Respuesta genérica: no revelamos si el email existe.
  return {
    success: true,
    message: 'Si la dirección existe, te hemos enviado un enlace para restablecer la contraseña.',
  }
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse({
    password: formData.get('password'),
    repeatPassword: formData.get('repeatPassword'),
  })
  if (!parsed.success) return { fieldErrors: fieldErrorsOf(parsed.error) }

  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) {
    redirect('/login?error=' + encodeURIComponent('El enlace ha caducado. Solicita uno nuevo.'))
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error) return { error: 'No se pudo actualizar la contraseña. Inténtalo de nuevo.' }

  redirect('/')
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  await clearTenantCookie()
  redirect('/login')
}
