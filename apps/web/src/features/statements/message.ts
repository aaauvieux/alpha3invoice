// Mensaje para enviar el estado de cuenta por WhatsApp o email. Funciones puras.
import { money } from './statement'

export type StatementMessageInput = {
  customerName: string | null
  generatedOn: string
  closing: number
  url: string
  expiresText: string | null
  companyName: string
}

// Texto del saldo: pendiente, a favor o sin saldo.
export function balanceSentence(closing: number): string {
  if (closing > 0) return `Saldo pendiente: ${money(closing)}.`
  if (closing < 0) return `Saldo a favor: ${money(-closing)}.`
  return 'No tienes saldo pendiente.'
}

export function buildStatementMessage(input: StatementMessageInput): string {
  const greeting = input.customerName?.trim() ? `Hola ${input.customerName.trim()},` : 'Hola,'
  const validity = input.expiresText ? ` (disponible hasta ${input.expiresText})` : ''
  return [
    greeting,
    `te envío tu estado de cuenta a ${input.generatedOn}. ${balanceSentence(input.closing)}`,
    `Puedes descargarlo aquí: ${input.url}${validity}.`,
    `Un saludo, ${input.companyName}.`,
  ].join(' ')
}

export function statementSubject(generatedOn: string): string {
  return `Estado de cuenta a ${generatedOn}`
}
