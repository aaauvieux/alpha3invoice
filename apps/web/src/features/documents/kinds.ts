// Tipos de documento de venta y su configuración. Función pura, sin UI ni BD.
// Todos comparten tabla, líneas, totales y RPC; cambia el tipo, la serie, el texto y los campos visibles.

export const DOC_KINDS = ['invoice', 'credit_note', 'quote', 'delivery_note'] as const
export type DocKind = (typeof DOC_KINDS)[number]

export const KIND_LABEL: Record<DocKind, string> = {
  invoice: 'Factura',
  credit_note: 'Rectificativa',
  quote: 'Presupuesto',
  delivery_note: 'Albarán',
}

export const KIND_PLURAL: Record<DocKind, string> = {
  invoice: 'Facturas',
  credit_note: 'Rectificativas',
  quote: 'Presupuestos',
  delivery_note: 'Albaranes',
}

// Prefijo de serie que asigna la BD al emitir (F1 = F, F2 = S).
export const KIND_SERIES: Record<DocKind, string> = {
  invoice: 'F',
  credit_note: 'R',
  quote: 'P',
  delivery_note: 'A',
}

// Ruta de listado y de nuevo documento por tipo.
export const KIND_PATH: Record<DocKind, { list: string; create: string }> = {
  invoice: { list: '/facturas', create: '/facturas/nueva' },
  credit_note: { list: '/facturas?vista=rectificativas', create: '/facturas' },
  quote: { list: '/presupuestos', create: '/presupuestos/nuevo' },
  delivery_note: { list: '/albaranes', create: '/albaranes/nuevo' },
}

// Nombre de archivo del PDF para descargas (sin caracteres problemáticos).
export const KIND_FILE_PREFIX: Record<DocKind, string> = {
  invoice: 'Factura',
  credit_note: 'Rectificativa',
  quote: 'Presupuesto',
  delivery_note: 'Albaran',
}

// Tipos de factura (columna invoice_type) válidos por tipo de documento.
export const INVOICE_TYPES_BY_KIND: Record<DocKind, readonly string[]> = {
  invoice: ['F1', 'F2'],
  credit_note: ['R1', 'R2', 'R3', 'R4', 'R5'],
  quote: [],
  delivery_note: [],
}

export function isDocKind(value: string): value is DocKind {
  return (DOC_KINDS as readonly string[]).includes(value)
}

// Un albarán o un presupuesto siempre llevan cliente. Una factura F2 puede no llevarlo;
// una rectificativa R5 también (la factura original tampoco lo tenía).
export function requiresCustomer(kind: DocKind, invoiceType: string | null): boolean {
  if (kind === 'quote' || kind === 'delivery_note') return true
  if (kind === 'invoice') return invoiceType !== 'F2'
  return false
}

export function kindOfRow(docType: string): DocKind {
  return isDocKind(docType) ? docType : 'invoice'
}
