// Validación de coherencia de la extracción. Funciones puras: cada incidencia se explica en español
// y señala los campos afectados para resaltarlos en la pantalla de revisión.
import { validateFiscalId } from '../../../lib/validators/nif'
import type { ConfidenceKey, Extraction } from './extraction'
import { normalizeNif } from './match'

const LOW_CONFIDENCE = 0.7
const TOLERANCE = 0.02
const INTRA_EU_VAT = /^[A-Z]{2}[A-Z0-9]{2,12}$/

const LABELS: Record<ConfidenceKey, string> = {
  supplier: 'el proveedor',
  invoiceNumber: 'el número de factura',
  issueDate: 'la fecha de emisión',
  total: 'el total',
  taxLines: 'el desglose de IVA',
}

export type ExtractionReview = { warnings: string[]; fields: ConfidenceKey[] }

const round2 = (value: number) => Math.round(value * 100) / 100

// Incidencias de una extracción. Lista vacía = todo cuadra y la IA está segura.
export function validateExtraction(extraction: Extraction): ExtractionReview {
  const warnings: string[] = []
  const fields = new Set<ConfidenceKey>()
  const flag = (field: ConfidenceKey, message: string) => {
    warnings.push(message)
    fields.add(field)
  }

  if (extraction.taxLines.length === 0) flag('taxLines', 'No se han detectado las líneas de IVA.')

  extraction.taxLines.forEach((line, index) => {
    const label = `Línea ${index + 1}`
    if (line.base !== null && line.vatRate !== null && line.vatAmount !== null) {
      const expected = round2((line.base * line.vatRate) / 100)
      if (Math.abs(expected - line.vatAmount) > TOLERANCE) {
        flag('taxLines', `${label}: la cuota de IVA (${line.vatAmount}) no coincide con base × ${line.vatRate} % (${expected}).`)
      }
    }
    if (line.base !== null && line.surchargeRate !== null && line.surchargeAmount !== null) {
      const expected = round2((line.base * line.surchargeRate) / 100)
      if (Math.abs(expected - line.surchargeAmount) > TOLERANCE) {
        flag('taxLines', `${label}: la cuota de recargo (${line.surchargeAmount}) no coincide con base × ${line.surchargeRate} % (${expected}).`)
      }
    }
  })

  if (extraction.total === null) {
    flag('total', 'No se ha detectado el total.')
  } else if (extraction.taxLines.length > 0 && extraction.taxLines.every((l) => l.base !== null && l.vatAmount !== null)) {
    const computed = round2(
      extraction.taxLines.reduce((sum, l) => sum + (l.base ?? 0) + (l.vatAmount ?? 0) + (l.surchargeAmount ?? 0), 0) - (extraction.irpfAmount ?? 0)
    )
    if (Math.abs(computed - extraction.total) > TOLERANCE) {
      flag('total', `El total (${extraction.total}) no cuadra con las bases, el IVA y la retención (${computed}).`)
    }
  }

  if (extraction.invoiceNumber === null) flag('invoiceNumber', 'No se ha detectado el número de factura.')
  if (extraction.issueDate === null) flag('issueDate', 'No se ha detectado la fecha de emisión.')

  // Los separadores (espacios, guiones, puntos) no cuentan: "A-5881.8501" es el mismo NIF.
  const nif = extraction.supplier.nif ? normalizeNif(extraction.supplier.nif) : null
  if (nif && !(validateFiscalId(nif).valid || INTRA_EU_VAT.test(nif))) {
    flag('supplier', 'El NIF del proveedor no es válido: revísalo antes de confirmar.')
  }

  if (extraction.currency && extraction.currency !== 'EUR') {
    flag('total', `La factura está en ${extraction.currency}. Revisa los importes en euros.`)
  }

  for (const key of Object.keys(LABELS) as ConfidenceKey[]) {
    const confidence = extraction.confidence[key]
    if (confidence !== null && confidence !== undefined && confidence < LOW_CONFIDENCE) {
      flag(key, `Confianza baja en ${LABELS[key]}.`)
    }
  }

  return { warnings, fields: [...fields] }
}
