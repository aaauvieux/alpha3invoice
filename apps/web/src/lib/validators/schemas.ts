import { z } from 'zod'
import { isValidFiscalId } from './nif'

const email = z
  .string({ error: 'Introduce tu email.' })
  .trim()
  .min(1, 'Introduce tu email.')
  .pipe(z.email({ error: 'El email no es válido.' }))

const password = z
  .string({ error: 'Introduce una contraseña.' })
  .min(8, 'La contraseña debe tener al menos 8 caracteres.')

export const loginSchema = z.object({
  email,
  password: z.string({ error: 'Introduce tu contraseña.' }).min(1, 'Introduce tu contraseña.'),
  next: z.string().optional(),
})

export const registerSchema = z
  .object({
    email,
    password,
    repeatPassword: z.string({ error: 'Repite la contraseña.' }),
  })
  .refine((data) => data.password === data.repeatPassword, {
    message: 'Las contraseñas no coinciden.',
    path: ['repeatPassword'],
  })

export const recoverSchema = z.object({ email })

export const newPasswordSchema = z
  .object({
    password,
    repeatPassword: z.string({ error: 'Repite la contraseña.' }),
  })
  .refine((data) => data.password === data.repeatPassword, {
    message: 'Las contraseñas no coinciden.',
    path: ['repeatPassword'],
  })

// Valores exactos que acepta el CHECK de app.tenants.entity_type (minúsculas).
export const ENTITY_TYPES = ['empresa', 'profesional'] as const

export const onboardingSchema = z.object({
  legal_name: z
    .string({ error: 'Introduce la razón social.' })
    .trim()
    .min(2, 'La razón social debe tener al menos 2 caracteres.')
    .max(120, 'La razón social es demasiado larga.'),
  nif: z
    .string({ error: 'Introduce el NIF o CIF.' })
    .trim()
    .refine(isValidFiscalId, 'El NIF o CIF no es válido.'),
  entity_type: z.enum(ENTITY_TYPES, { error: 'Selecciona un tipo.' }),
})

export const tenantIdSchema = z.uuid({ error: 'Empresa no válida.' })
