// Estado de cuenta: resumen y líneas a partir de la RPC customer_statement. Funciones puras.
import type { Database } from '../../lib/supabase/database.types'
import { formatCurrency } from '../../lib/format'
import { formatDateOnly } from '../../lib/dates'
import { documentHref, type DocKind } from '../documents/kinds'
import { customerLabel } from '../documents/simplified'

export type StatementRpcRow = Database['app']['Functions']['customer_statement']['Returns'][number]

export type StatementLine = {
  key: string
  kind: 'opening' | 'invoice' | 'credit_note' | 'payment'
  date: string | null
  documentId: string | null
  paymentId: string | null
  number: string | null
  description: string
  debit: number
  credit: number
  balance: number
}

export type StatementSummary = {
  opening: number
  charges: number
  credits: number
  closing: number
}

export const round2 = (value: number): number => Math.round(value * 100) / 100

const KINDS = ['opening', 'invoice', 'credit_note', 'payment'] as const

export function toStatementLines(rows: StatementRpcRow[]): StatementLine[] {
  return rows.map((row, index) => {
    const kind = (KINDS as readonly string[]).includes(row.row_type) ? (row.row_type as StatementLine['kind']) : 'invoice'
    return {
      key: `${row.sort_key}-${index}`,
      kind,
      date: row.movement_date || null,
      documentId: row.document_id || null,
      paymentId: row.payment_id || null,
      number: row.number || null,
      description: row.description,
      debit: round2(Number(row.debit ?? 0)),
      credit: round2(Number(row.credit ?? 0)),
      balance: round2(Number(row.balance ?? 0)),
    }
  })
}

// Saldo anterior = línea "opening" (sólo con fecha de inicio). Cargos y abonos suman todo el periodo.
// Saldo final = saldo de la última línea; sin líneas, el saldo anterior.
export function summarizeLines(lines: StatementLine[]): StatementSummary {
  const opening = lines.find((line) => line.kind === 'opening')?.balance ?? 0
  const movements = lines.filter((line) => line.kind !== 'opening')
  const charges = round2(movements.reduce((sum, line) => sum + line.debit, 0))
  const credits = round2(movements.reduce((sum, line) => sum + line.credit, 0))
  const last = lines.at(-1)
  return { opening, charges, credits, closing: last ? last.balance : opening }
}

// Enlace al documento o cobro de una línea. El saldo anterior no enlaza.
export function lineHref(line: StatementLine): string | null {
  if (line.kind === 'payment') return line.paymentId ? `/cobros/${line.paymentId}` : null
  if (line.kind === 'opening' || !line.documentId) return null
  const kind: DocKind = line.kind === 'credit_note' ? 'credit_note' : 'invoice'
  return documentHref(kind, line.documentId)
}

export function money(value: number): string {
  return formatCurrency(value).replace(/ /g, ' ')
}

// Saldo negativo: "a favor" (el cliente tiene saldo a su favor).
export function balanceText(balance: number): string {
  if (balance < 0) return `${money(-balance)} a favor`
  return money(balance)
}

export type StatementOverdueRow = {
  number: string | null
  dueDate: string | null
  daysOverdue: number
  pending: number
}

export type StatementModelInput = {
  issuer: { name: string; nif: string | null }
  customer: { name: string | null; nif: string | null }
  periodLabel: string
  from: string | null
  to: string | null
  generatedOn: string
  lines: StatementLine[]
  overdue: StatementOverdueRow[]
}

export type StatementPdfModel = {
  title: string
  issuer: { name: string; nif: string }
  customer: { name: string; nif: string }
  period: string
  generatedOn: string
  summary: { label: string; value: string; danger: boolean }[]
  ledger: { key: string; date: string; number: string; description: string; debit: string; credit: string; balance: string; opening: boolean }[]
  overdue: { number: string; dueDate: string; daysOverdue: string; pending: string }[]
  empty: boolean
}

export function buildStatementModel(input: StatementModelInput): StatementPdfModel {
  const summary = summarizeLines(input.lines)
  const fromText = input.from ? formatDateOnly(input.from, 'short') : 'inicio'
  const toText = input.to ? formatDateOnly(input.to, 'short') : 'hoy'
  const periodText = input.from || input.to ? `${fromText} – ${toText}` : 'Todo el historial'
  const overdueTotal = round2(input.overdue.reduce((sum, row) => sum + row.pending, 0))
  return {
    title: 'ESTADO DE CUENTA',
    issuer: { name: input.issuer.name, nif: input.issuer.nif ?? '' },
    customer: { name: customerLabel(input.customer.name), nif: input.customer.nif ?? '' },
    period: `${input.periodLabel} (${periodText})`,
    generatedOn: input.generatedOn,
    summary: [
      { label: 'Saldo anterior', value: balanceText(summary.opening), danger: false },
      { label: 'Cargos del periodo', value: money(summary.charges), danger: false },
      { label: 'Abonos del periodo', value: money(summary.credits), danger: false },
      { label: 'Saldo final', value: balanceText(summary.closing), danger: false },
      { label: 'Vencido', value: money(overdueTotal), danger: overdueTotal > 0 },
    ],
    ledger: input.lines.map((line) => ({
      key: line.key,
      date: line.date ? formatDateOnly(line.date, 'short') : '',
      number: line.number ?? '',
      description: line.description,
      debit: line.debit ? money(line.debit) : '',
      credit: line.credit ? money(line.credit) : '',
      balance: balanceText(line.balance),
      opening: line.kind === 'opening',
    })),
    overdue: input.overdue.map((row) => ({
      number: row.number ?? 'Sin número',
      dueDate: row.dueDate ? formatDateOnly(row.dueDate, 'short') : '—',
      daysOverdue: String(row.daysOverdue),
      pending: money(row.pending),
    })),
    empty: input.lines.length === 0,
  }
}

// Marca de tiempo para nombres de fichero únicos: yyyymmdd-hhmmss en hora de Madrid.
export function statementStamp(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '00'
  return `${get('year')}${get('month')}${get('day')}-${get('hour')}${get('minute')}${get('second')}`
}
