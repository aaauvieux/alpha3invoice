import * as z from 'zod'
import { normalizeFiscalId, validateFiscalId } from '../../lib/validators/nif'
import { clearNoneFields, noneToNull } from '../../lib/none'

// Datos de la empresa: esquema compartido por cliente y servidor. No importar nada de servidor aquí.

const ENTITY_TYPES = ['empresa', 'profesional'] as const

const text = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres.`).optional()

const PHONE = /^\+?[\d\s]+$/

// country_code: código de la empresa (ES u otro). Sólo ES exige código postal de 5 dígitos.
export function companySchemaFor(countryCode: string) {
  const core = z
    .object({
      legal_name: z
        .string({ error: 'Introduce la razón social.' })
        .trim()
        .min(2, 'Debe tener al menos 2 caracteres.')
        .max(200, 'Máximo 200 caracteres.'),
      trade_name: text(200),
      nif: z.string({ error: 'Introduce el NIF.' }).trim().min(1, 'Introduce el NIF.').max(20, 'Máximo 20 caracteres.'),
      entity_type: z.enum(ENTITY_TYPES, { error: 'Selecciona el tipo de entidad.' }),
      default_irpf_rate: z.string().trim().optional(),
      address_line: text(200),
      postal_code: text(20),
      city: text(100),
      province: text(100),
      country: text(100),
      phone: text(30),
      email: text(254),
    })
    .superRefine((data, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message })

      const check = validateFiscalId(data.nif)
      if (!check.valid) issue('nif', check.reason)

      if (countryCode === 'ES' && data.postal_code && !/^\d{5}$/.test(data.postal_code)) {
        issue('postal_code', 'El código postal español tiene 5 dígitos.')
      }

      if (data.email && !z.email().safeParse(data.email).success) issue('email', 'El email no es válido.')

      if (data.phone) {
        const digits = data.phone.replace(/\D/g, '')
        if (!PHONE.test(data.phone) || digits.length < 9 || digits.length > 15) {
          issue('phone', 'El teléfono debe tener entre 9 y 15 dígitos.')
        }
      }

      // Vacío = sin retención (tasa 0). Sólo se valida si hay una tasa.
      const irpf = noneToNull(data.default_irpf_rate)
      if (irpf !== null) {
        const rate = Number(irpf)
        if (!Number.isFinite(rate) || rate < 0 || rate > 100) issue('default_irpf_rate', 'Retención IRPF no válida.')
      }
    })
    .transform((data) => {
      const nonEmpty = (value: string | undefined) => (value ? value : null)
      return {
        legal_name: data.legal_name,
        trade_name: nonEmpty(data.trade_name),
        nif: normalizeFiscalId(data.nif),
        entity_type: data.entity_type,
        // Sólo los profesionales aplican retención por defecto; en empresa se guarda 0.
        default_irpf_rate: data.entity_type === 'profesional' ? Number(noneToNull(data.default_irpf_rate) ?? 0) : 0,
        address_line: nonEmpty(data.address_line),
        postal_code: nonEmpty(data.postal_code),
        city: nonEmpty(data.city),
        province: nonEmpty(data.province),
        country: nonEmpty(data.country) ?? '',
        phone: nonEmpty(data.phone),
        email: data.email ? data.email.toLowerCase() : null,
      }
    })

  return z.preprocess((input) => clearNoneFields(input, ['default_irpf_rate']), core)
}
