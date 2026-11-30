// Validación de los ficheros subidos como gasto (PDF o imagen). Funciones puras.

export const EXPENSE_MAX_FILE_BYTES = 10 * 1024 * 1024

export const EXPENSE_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const
export type ExpenseMime = (typeof EXPENSE_MIME_TYPES)[number]

export type UploadCheck = { ok: true; mime: ExpenseMime; extension: string } | { ok: false; error: string }

const EXTENSIONS: Record<ExpenseMime, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

// Si el navegador no informa del tipo (o informa uno genérico), se decide por la extensión del nombre.
const MIME_BY_EXTENSION: Record<string, ExpenseMime> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

const HEIC = /\.(heic|heif)$/i
const GENERIC_TYPES = ['', 'application/octet-stream']

function extensionOf(name: string): string {
  const match = /\.([A-Za-z0-9]+)$/.exec(name)
  return match ? match[1].toLowerCase() : ''
}

// Tipo MIME efectivo: el declarado si es admitido; si es genérico o falta, el de la extensión.
function effectiveMime(name: string, declared: string): ExpenseMime | null {
  if (GENERIC_TYPES.includes(declared)) return MIME_BY_EXTENSION[extensionOf(name)] ?? null
  return (EXPENSE_MIME_TYPES as readonly string[]).includes(declared) ? (declared as ExpenseMime) : null
}

// Comprueba tipo y tamaño. HEIC/HEIF se rechaza con una indicación para exportar a JPG.
export function validateExpenseUpload(file: { name: string; type: string; size: number }): UploadCheck {
  if (HEIC.test(file.name) || file.type === 'image/heic' || file.type === 'image/heif') {
    return { ok: false, error: 'Las fotos en HEIC no se admiten. Expórtalas como JPG desde la galería e inténtalo de nuevo.' }
  }
  const mime = effectiveMime(file.name, file.type)
  if (!mime) return { ok: false, error: 'Formato no admitido. Sube un PDF, JPG, PNG o WEBP.' }
  if (file.size <= 0) return { ok: false, error: 'El fichero está vacío.' }
  if (file.size > EXPENSE_MAX_FILE_BYTES) return { ok: false, error: 'El fichero supera los 10 MB.' }
  return { ok: true, mime, extension: EXTENSIONS[mime] }
}
