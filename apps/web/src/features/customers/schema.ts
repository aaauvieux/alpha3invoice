import * as z from 'zod'
import { normalizeFiscalId, validateFiscalId } from '../../lib/validators/nif'
import { normalizeIban, validateIban } from '../../lib/validators/iban'
import { MAX_PAYMENT_TERMS, PAYMENT_TERMS_OPTIONS } from '../payments/due-date'

// Esquema compartido por cliente y servidor. No importar nada de servidor aquí.

export const COUNTRY_CODES = ['ES', 'XX'] as const
export type CountryCode = (typeof COUNTRY_CODES)[number]

export const SPAIN = 'España'

// Opción del desplegable: '' = usar las condiciones de la empresa; 'custom' = días libres (0–365).
export const TERMS_CUSTOM = 'custom'

// Traduce la elección del formulario a días. null = usar las condiciones de la empresa.
export function termsFromForm(
  choice: string | undefined,
  custom: string | undefined
): { ok: true; value: number | null } | { ok: false; error: string } {
  const picked = (choice ?? '').trim()
  if (picked === '') return { ok: true, value: null }
  if (picked === TERMS_CUSTOM) {
    const raw = (custom ?? '').trim()
    const days = Number(raw)
    if (!/^\d{1,3}$/.test(raw) || days > MAX_PAYMENT_TERMS) {
      return { ok: false, error: `Indica un número de días entre 0 y ${MAX_PAYMENT_TERMS}.` }
    }
    return { ok: true, value: days }
  }
  const option = (PAYMENT_TERMS_OPTIONS as readonly number[]).find((d) => String(d) === picked)
  if (option === undefined) return { ok: false, error: 'Selecciona un plazo de pago válido.' }
  return { ok: true, value: option }
}

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres.`)
    .optional()

const rawCustomerSchema = z.object({
  legal_name: z
    .string({ error: 'Introduce el nombre o razón social.' })
    .trim()
    .min(2, 'Debe tener al menos 2 caracteres.')
    .max(200, 'Máximo 200 caracteres.'),
  country_code: z.enum(COUNTRY_CODES, { error: 'Selecciona un país.' }),
  country: text(100),
  nif: text(20),
  address_line: text(200),
  city: text(100),
  postal_code: text(20),
  province: text(100),
  email: text(254),
  phone: text(30),
  iban: text(50),
  payment_terms: text(10),
  payment_terms_custom: text(10),
  notes: text(2000),
})

export const customerSchema = rawCustomerSchema
  .superRefine((data, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message })

    if (data.country_code === 'XX' && !data.country) {
      issue('country', 'Indica el nombre del país.')
    }

    if (data.nif) {
      if (data.country_code === 'ES') {
        const check = validateFiscalId(data.nif)
        if (!check.valid) issue('nif', check.reason)
      }
    }

    if (data.country_code === 'ES' && data.postal_code && !/^\d{5}$/.test(data.postal_code)) {
      issue('postal_code', 'El código postal español tiene 5 dígitos.')
    }

    if (data.email && !z.email().safeParse(data.email).success) {
      issue('email', 'El email no es válido.')
    }

    if (data.phone) {
      const digits = data.phone.replace(/\D/g, '')
      if (!/^\+?[\d\s]+$/.test(data.phone) || digits.length < 9 || digits.length > 15) {
        issue('phone', 'El teléfono debe tener entre 9 y 15 dígitos.')
      }
    }

    if (data.iban) {
      const check = validateIban(data.iban)
      if (!check.valid) issue('iban', check.reason)
    }

    const terms = termsFromForm(data.payment_terms, data.payment_terms_custom)
    if (!terms.ok) issue(data.payment_terms === TERMS_CUSTOM ? 'payment_terms_custom' : 'payment_terms', terms.error)
  })
  .transform((data) => {
    const nonEmpty = (value: string | undefined) => (value ? value : null)
    const isSpain = data.country_code === 'ES'
    const terms = termsFromForm(data.payment_terms, data.payment_terms_custom)
    return {
      payment_terms_days: terms.ok ? terms.value : null,
      legal_name: data.legal_name,
      country_code: data.country_code,
      country: isSpain ? SPAIN : (nonEmpty(data.country) ?? ''),
      nif: data.nif ? normalizeFiscalId(data.nif) : null,
      address_line: nonEmpty(data.address_line),
      city: nonEmpty(data.city),
      postal_code: nonEmpty(data.postal_code),
      province: nonEmpty(data.province),
      email: data.email ? data.email.toLowerCase() : null,
      phone: nonEmpty(data.phone),
      iban: data.iban ? normalizeIban(data.iban) : null,
      notes: nonEmpty(data.notes),
    }
  })

export type CustomerInput = z.output<typeof customerSchema>
export type CustomerFormValues = z.input<typeof rawCustomerSchema>

// Errores por campo para mostrar inline.
export function fieldErrorsOf(error: z.ZodError): Record<string, string[]> {
  const { fieldErrors } = z.flattenError(error)
  return Object.fromEntries(
    Object.entries(fieldErrors).map(([key, messages]) => [key, (messages ?? []) as string[]])
  )
}
