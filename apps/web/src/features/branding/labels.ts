import type { DocType } from './template'

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  invoice: 'Factura',
  credit_note: 'Rectificativa',
  quote: 'Presupuesto',
  delivery_note: 'Albarán',
  receipt: 'Recibo',
}

// Tipos cuyo PDF todavía no se genera en la web: su plantilla se guarda, pero no se usa aún.
export const DOC_TYPES_WITHOUT_PDF: readonly DocType[] = ['credit_note', 'quote', 'delivery_note', 'receipt']
