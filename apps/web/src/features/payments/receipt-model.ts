// Modelo del recibo en PDF. Función pura: formatea todo lo que se imprime.
import { formatDateOnly } from '../../lib/dates'
import { amountToWordsEs } from '../../lib/amount-to-words-es'
import { methodLabel } from './status'

export type ReceiptModelInput = {
  fullNumber: string | null
  paymentDate: string
  amount: number
  method: string
  reference: string | null
  status: string
  customerName: string | null
  issuerName: string
  issuerNif: string
  // Facturas a las que aplica el cobro (concepto del recibo).
  allocations: { number: string | null; amount: number }[]
  unapplied: number
}

export type ReceiptPdfModel = {
  title: string
  number: string
  date: string
  issuer: { name: string; nif: string }
  // "Recibí de …": cliente identificado o consumidor final.
  payerLine: string
  amountText: string
  amountWords: string
  concept: { label: string; amount: string }[]
  method: string
  reference: string | null
  unappliedText: string | null
  cancelled: boolean
  watermark: string | null
}

const currency = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })

export function buildReceiptModel(input: ReceiptModelInput): ReceiptPdfModel {
  const cancelled = input.status === 'cancelled'
  const payer = input.customerName?.trim()
  const unapplied = Math.round(input.unapplied * 100) / 100
  return {
    title: 'RECIBO',
    number: input.fullNumber ?? 'Sin número',
    date: formatDateOnly(input.paymentDate),
    issuer: { name: input.issuerName, nif: input.issuerNif },
    payerLine: payer ? `Recibí de ${payer}` : 'Recibí de cliente final (sin identificar)',
    amountText: currency.format(input.amount),
    amountWords: amountToWordsEs(input.amount),
    concept: input.allocations.map((row) => ({
      label: row.number ? `Factura ${row.number}` : 'Factura',
      amount: currency.format(row.amount),
    })),
    method: methodLabel(input.method),
    reference: input.reference?.trim() || null,
    unappliedText:
      unapplied > 0 ? `Saldo a favor del cliente: ${currency.format(unapplied)}` : null,
    cancelled,
    watermark: cancelled ? 'ANULADO' : null,
  }
}
