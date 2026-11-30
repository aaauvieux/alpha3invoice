import * as z from 'zod'
import { normalizeFiscalId, validateFiscalId } from '../../lib/validators/nif'
import { normalizeIban, validateIban } from '../../lib/validators/iban'
import { clearNoneFields } from '../../lib/none'
import { termsFromForm } from '../customers/schema'

// Esquema compartido por proveedor (cliente y servidor). No importar nada de servidor aquí.

export const SUPPLIER_COUNTRY_CODES = ['ES', 'XX'] as const
const SPAIN = 'España'

// IVA intracomunitario: dos letras de país y 2–12 caracteres alfanuméricos (p. ej. FR12345678901).
const INTRA_EU_VAT = /^[A-Z]{2}[A-Z0-9]{2,12}$/

// Proveedor español: NIF/CIF válido. Otro país: IVA intracomunitario o identificador fiscal válido.
export function isAcceptableSupplierNif(nif: string, countryCode: string): boolean {
  const normalized = nif.replace(/[\s.-]/g, '').toUpperCase()
  if (countryCode === 'ES') return validateFiscalId(nif).valid
  return INTRA_EU_VAT.test(normalized) || validateFiscalId(nif).valid
}

const text = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres.`).optional()

const PHONE = /^\+?[\d\s]+$/

const rawSupplierSchema = z.object({
  legal_name: z
    .string({ error: 'Introduce la razón social.' })
    .trim()
    .min(2, 'Debe tener al menos 2 caracteres.')
    .max(200, 'Máximo 200 caracteres.'),
  nif: text(20),
  country_code: z.enum(SUPPLIER_COUNTRY_CODES, { error: 'Selecciona un país.' }),
  country: text(100),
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

// Condiciones de pago: "Contado" (vacío o 0) se guarda como null; resto, días 0–365.
export function supplierTermsOf(choice: string | undefined, custom: string | undefined): { ok: true; value: number | null } | { ok: false; error: string } {
  const terms = termsFromForm(choice, custom)
  if (!terms.ok) return terms
  return { ok: true, value: terms.value === 0 ? null : terms.value }
}

export const supplierSchema = z.preprocess(
  (input) => clearNoneFields(input, ['payment_terms']),
  rawSupplierSchema
    .superRefine((data, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message })

      if (data.country_code === 'XX' && !data.country) issue('country', 'Indica el nombre del país.')

      if (data.nif && !isAcceptableSupplierNif(data.nif, data.country_code)) {
        issue('nif', data.country_code === 'ES' ? 'NIF/CIF no válido.' : 'Indica un NIF/CIF o un IVA intracomunitario válido.')
      }

      if (data.country_code === 'ES' && data.postal_code && !/^\d{5}$/.test(data.postal_code)) {
        issue('postal_code', 'El código postal español tiene 5 dígitos.')
      }

      if (data.email && !z.email().safeParse(data.email).success) issue('email', 'El email no es válido.')

      if (data.phone) {
        const digits = data.phone.replace(/\D/g, '')
        if (!PHONE.test(data.phone) || digits.length < 9 || digits.length > 15) {
          issue('phone', 'El teléfono debe tener entre 9 y 15 dígitos.')
        }
      }

      if (data.iban) {
        const check = validateIban(data.iban)
        if (!check.valid) issue('iban', check.reason)
      }

      const terms = supplierTermsOf(data.payment_terms, data.payment_terms_custom)
      if (!terms.ok) issue(data.payment_terms === 'custom' ? 'payment_terms_custom' : 'payment_terms', terms.error)
    })
    .transform((data) => {
      const nonEmpty = (value: string | undefined) => (value ? value : null)
      const isSpain = data.country_code === 'ES'
      const terms = supplierTermsOf(data.payment_terms, data.payment_terms_custom)
      return {
        legal_name: data.legal_name,
        nif: data.nif ? normalizeFiscalId(data.nif) : null,
        country_code: data.country_code,
        country: isSpain ? SPAIN : (nonEmpty(data.country) ?? ''),
        address_line: nonEmpty(data.address_line),
        city: nonEmpty(data.city),
        postal_code: nonEmpty(data.postal_code),
        province: nonEmpty(data.province),
        email: data.email ? data.email.toLowerCase() : null,
        phone: nonEmpty(data.phone),
        iban: data.iban ? normalizeIban(data.iban) : null,
        payment_terms_days: terms.ok ? terms.value : null,
        notes: nonEmpty(data.notes),
      }
    })
)

export type SupplierInput = z.output<typeof supplierSchema>
