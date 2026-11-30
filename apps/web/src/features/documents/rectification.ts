// Rectificativas: tipos de rectificación (R1–R5) y reglas de la rectificativa. Función pura.

export type RectificationCode = 'R1' | 'R2' | 'R3' | 'R4' | 'R5'

export const RECTIFICATION_OPTIONS: { value: Exclude<RectificationCode, 'R5'>; label: string; help: string }[] = [
  {
    value: 'R1',
    label: 'R1 · Error fundado en derecho',
    help: 'Causas del art. 80 Uno, Dos y Seis de la Ley del IVA: devoluciones, descuentos posteriores o resolución de la operación.',
  },
  {
    value: 'R2',
    label: 'R2 · Concurso de acreedores',
    help: 'Rectificación por concurso de acreedores (art. 80 Tres de la Ley del IVA).',
  },
  {
    value: 'R3',
    label: 'R3 · Créditos incobrables',
    help: 'Créditos incobrables (art. 80 Cuatro de la Ley del IVA).',
  },
  {
    value: 'R4',
    label: 'R4 · Resto de causas',
    help: 'Otras causas, como errores en datos, importes o conceptos.',
  },
]

export const SIMPLIFIED_RECTIFICATION: RectificationCode = 'R5'
export const SIMPLIFIED_RECTIFICATION_LABEL = 'R5 · Rectificativa de factura simplificada'

export const REASON_MAX = 500

// Tipo de rectificación que corresponde: la original F2 usa R5 fijo; si no, el elegido por el usuario.
export function rectificationFor(originalInvoiceType: string | null, chosen: RectificationCode): RectificationCode {
  return originalInvoiceType === 'F2' ? SIMPLIFIED_RECTIFICATION : chosen
}

export function isRectificationCode(value: string): value is RectificationCode {
  return /^R[1-5]$/.test(value)
}

// Texto de la cabecera de la rectificativa en el PDF y en el editor.
export function rectifiesText(originalNumber: string, originalDateLabel: string): string {
  return `Rectifica la factura ${originalNumber} de fecha ${originalDateLabel}`
}

// Motivo obligatorio, sin espacios sobrantes y con límite.
export function validateReason(reason: string): string | null {
  const trimmed = reason.trim()
  if (!trimmed) return 'Indica el motivo de la rectificación.'
  if (trimmed.length > REASON_MAX) return `El motivo no puede superar ${REASON_MAX} caracteres.`
  return null
}
