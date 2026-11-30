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

// Sección de la app de cada tipo (primer segmento de su ruta). Facturas y rectificativas comparten /facturas.
const SECTION: Record<DocKind, string> = {
  invoice: 'facturas',
  credit_note: 'facturas',
  quote: 'presupuestos',
  delivery_note: 'albaranes',
}

// Segmento de "nuevo documento" por tipo (la ruta de facturas es /facturas/nueva).
const NEW_SEGMENT: Record<DocKind, string> = {
  invoice: 'nueva',
  credit_note: 'nueva',
  quote: 'nuevo',
  delivery_note: 'nuevo',
}

// Quita barras sobrantes de un segmento: "/a/" -> "a".
function segment(value: string): string {
  return value.replace(/^\/+|\/+$/g, '')
}

// Ruta absoluta de la app para un documento. Siempre una sola barra inicial, sin "//" ni barra final.
//  documentHref('quote')                -> /presupuestos
//  documentHref('quote', undefined, 'new') -> /presupuestos/nuevo
//  documentHref('quote', id)            -> /presupuestos/<id>
//  documentHref('quote', id, 'pdf')     -> /documentos/<id>/pdf   (PDF genérico para todos los tipos)
export function documentHref(kind: DocKind, id?: string, suffix?: 'new' | 'pdf'): string {
  if (suffix === 'pdf') {
    if (!id) throw new Error('documentHref: el PDF necesita id')
    return `/documentos/${segment(id)}/pdf`
  }
  if (!id) {
    return suffix === 'new' ? `/${SECTION[kind]}/${NEW_SEGMENT[kind]}` : `/${SECTION[kind]}`
  }
  return `/${SECTION[kind]}/${segment(id)}`
}

// Ruta de listado y de nuevo documento por tipo. Los listados de rectificativas usan la vista de facturas.
export const KIND_PATH: Record<DocKind, { list: string; create: string }> = {
  invoice: { list: documentHref('invoice'), create: documentHref('invoice', undefined, 'new') },
  credit_note: { list: `${documentHref('credit_note')}?vista=rectificativas`, create: documentHref('credit_note') },
  quote: { list: documentHref('quote'), create: documentHref('quote', undefined, 'new') },
  delivery_note: { list: documentHref('delivery_note'), create: documentHref('delivery_note', undefined, 'new') },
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
