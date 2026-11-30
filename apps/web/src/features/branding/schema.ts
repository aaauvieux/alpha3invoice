import * as z from 'zod'
import { DOC_TYPES, isHexColor, type DocType } from './template'

export const MARGIN_MIN_MM = 0
export const MARGIN_MAX_MM = 50
export const FOOTER_MAX_LENGTH = 500

// Entrada numérica en mm: admite coma o punto decimal, hasta 2 decimales.
const MM_PATTERN = /^\d{1,2}([.,]\d{1,2})?$/

export function parseMm(value: string): number | null {
  const normalized = value.trim()
  if (!MM_PATTERN.test(normalized)) return null
  const parsed = Number(normalized.replace(',', '.'))
  if (parsed < MARGIN_MIN_MM || parsed > MARGIN_MAX_MM) return null
  return parsed
}

function mmField(label: string) {
  return z
    .string()
    .refine((value) => parseMm(value) !== null, {
      message: `${label}: introduce un valor entre ${MARGIN_MIN_MM} y ${MARGIN_MAX_MM} mm.`,
    })
    .transform((value) => parseMm(value) ?? 0)
}

export const docTypeSchema = z.enum(DOC_TYPES, { error: 'Tipo de documento no válido.' })

export const templateSettingsSchema = z.object({
  doc_type: docTypeSchema,
  margin_top_mm: mmField('Margen superior'),
  margin_bottom_mm: mmField('Margen inferior'),
  margin_left_mm: mmField('Margen izquierdo'),
  margin_right_mm: mmField('Margen derecho'),
  accent_color: z
    .string()
    .trim()
    .refine((value) => value === '' || isHexColor(value), { message: 'Color no válido. Usa el formato #RRGGBB.' })
    .transform((value): string | null => (value === '' ? null : value)),
  footer_text: z
    .string()
    .trim()
    .max(FOOTER_MAX_LENGTH, { message: `El pie no puede superar ${FOOTER_MAX_LENGTH} caracteres.` })
    .transform((value): string | null => (value === '' ? null : value)),
  show_logo: z.boolean(),
})

export type TemplateSettings = z.output<typeof templateSettingsSchema>

// Tipo de IVA por defecto: decimal con coma o punto, 0–100.
export function parseVatRate(value: string): number | null {
  const normalized = value.trim()
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(normalized)) return null
  const parsed = Number(normalized.replace(',', '.'))
  return parsed >= 0 && parsed <= 100 ? parsed : null
}

export function isDocType(value: string): value is DocType {
  return (DOC_TYPES as readonly string[]).includes(value)
}

export function fieldErrorsOf(error: z.ZodError): Record<string, string[]> {
  return z.flattenError(error).fieldErrors as Record<string, string[]>
}
