import { formatDateOnly } from '../../../lib/dates'
import { mmToPt } from '../../branding/geometry'
import { DEFAULT_MARGINS_MM, type ResolvedTemplate } from '../../branding/template'
import { isHeadingLine } from '../heading'
import type { DocKind } from '../kinds'
import { rectifiesText } from '../rectification'

// Modelo de vista de la factura en PDF. Función pura: formatea todo lo que se imprime.
// El componente de React-PDF sólo dibuja este modelo.

export type PdfDocumentInput = {
  status: string
  full_number: string | null
  invoice_type: string | null
  issue_date: string | null
  operation_date: string | null
  due_date: string | null
  customer_name: string | null
  customer_nif: string | null
  customer_address: string | null
  customer_postal_code: string | null
  customer_city: string | null
  customer_province: string | null
  customer_country: string | null
  notes: string | null
  irpf_rate: number
  tax_base: number
  vat_total: number
  surcharge_total: number
  irpf_amount: number
  total: number
  // Opcionales: tipo de documento y datos de la factura rectificada (sólo rectificativas).
  doc_type?: string | null
  rectified_number?: string | null
  rectified_issue_date?: string | null
  rectification_reason?: string | null
}

export type PdfLineInput = {
  description: string
  quantity: number
  unit_price: number
  discount_pct: number
  vat_rate: number
  surcharge_rate: number
  line_base: number | null
}

export type PdfBreakdownInput = {
  vat_rate: number | null
  surcharge_rate: number | null
  base: number | null
  vat_amount: number | null
  surcharge_amount: number | null
}

export type PdfTenantInput = {
  legal_name: string
  nif: string
  address_line: string | null
  postal_code: string | null
  city: string | null
  province: string | null
  country: string
  email: string | null
  phone: string | null
  document_footer: string | null
  brand_color: string | null
  logo_path: string | null
}

export type InvoicePdfModel = {
  isDraft: boolean
  title: string
  numberLabel: string
  series: string | null
  issueDate: string | null
  operationDate: string | null
  dueDate: string | null
  issuer: {
    name: string
    nif: string
    addressLines: string[]
    contact: string | null
  }
  recipient: {
    name: string
    nif: string | null
    addressLines: string[]
  } | null
  lines: {
    description: string
    quantity: string
    unitPrice: string
    discount: string
    vatRate: string
    amount: string
    // Línea de encabezado (cantidad 0 y precio 0): se imprime en negrita, sin importes.
    heading: boolean
  }[]
  breakdown: {
    base: string
    vatRate: string
    vatAmount: string
    surcharge: { rate: string; amount: string } | null
  }[]
  totals: {
    taxBase: string
    vatTotal: string
    surchargeTotal: string | null
    irpf: { rate: string; amount: string } | null
    total: string
    // "IVA incluido" junto al total en factura simplificada (F2); null en F1.
    vatIncludedNote: string | null
  }
  notes: string | null
  footer: string | null
  brandColor: string
  hasLogo: boolean
  // Márgenes de página en puntos PDF.
  marginsPt: { top: number; bottom: number; left: number; right: number }
  kind: DocKind
  // "Vencimiento" en facturas y rectificativas; "Válido hasta" en presupuestos.
  dueLabel: string
  // false en albaranes sin valorar: no se imprimen precios, IVA ni totales.
  valued: boolean
  // Tres líneas de referencia de la rectificativa (texto, tipo, motivo). null en el resto.
  rectification: string[] | null
}

const DEFAULT_BRAND = '#1f2937'
const HEX = /^#[0-9a-fA-F]{6}$/

const currency = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })
const quantityFormat = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 3 })
const percentFormat = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

export function money(value: number): string {
  return currency.format(value)
}

export function percent(value: number): string {
  return `${percentFormat.format(value)} %`
}


function nonEmpty(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function addressLinesOf(parts: {
  address: string | null
  postalCode: string | null
  city: string | null
  province: string | null
  country: string | null
}): string[] {
  const lines = [
    nonEmpty(parts.address),
    [nonEmpty(parts.postalCode), nonEmpty(parts.city)].filter(Boolean).join(' ') || null,
    [nonEmpty(parts.province), nonEmpty(parts.country)].filter(Boolean).join(', ') || null,
  ]
  return lines.filter((line): line is string => line !== null)
}

// Serie: parte del número completo antes del guion (p. ej. "F2026" en "F2026-0001").
export function seriesOf(fullNumber: string | null): string | null {
  if (!fullNumber || !fullNumber.includes('-')) return null
  return fullNumber.split('-')[0] || null
}

// Título del documento en el PDF según su tipo.
export function kindTitle(kind: DocKind, simplified: boolean): string {
  if (kind === 'credit_note') return 'FACTURA RECTIFICATIVA'
  if (kind === 'quote') return 'PRESUPUESTO'
  if (kind === 'delivery_note') return 'ALBARÁN'
  return simplified ? 'FACTURA SIMPLIFICADA' : 'FACTURA'
}

export function buildInvoicePdfModel(
  document: PdfDocumentInput,
  lines: PdfLineInput[],
  breakdown: PdfBreakdownInput[],
  tenant: PdfTenantInput,
  // template: plantilla resuelta del tenant (acento, pie, márgenes). Sin ella se usan los datos del tenant.
  options: { hasLogo?: boolean; template?: ResolvedTemplate; kind?: DocKind; valued?: boolean } = {}
): InvoicePdfModel {
  const isDraft = document.status === 'draft'
  const isSimplified = document.invoice_type === 'F2'
  const kind: DocKind = options.kind ?? ((document.doc_type as DocKind | null | undefined) ?? 'invoice')
  const valued = options.valued ?? true
  const title = kindTitle(kind, isSimplified)
  const rectification =
    kind === 'credit_note'
      ? [
          rectifiesText(
            document.rectified_number ?? 'sin número',
            document.rectified_issue_date ? formatDateOnly(document.rectified_issue_date, 'short') : 'sin fecha'
          ),
          `Tipo ${document.invoice_type ?? '—'} · Rectificación por diferencias`,
          `Motivo: ${nonEmpty(document.rectification_reason) ?? '—'}`,
        ]
      : null
  const issueDate = document.issue_date
  // La fecha de operación sólo se imprime si es distinta de la de expedición.
  const operationDate =
    document.operation_date && document.operation_date !== issueDate ? document.operation_date : null

  const hasIrpf = Number(document.irpf_amount) > 0 && Number(document.irpf_rate) > 0
  const surchargeTotal = Number(document.surcharge_total)

  const recipientName = nonEmpty(document.customer_name)
  const recipient = recipientName
    ? {
        name: recipientName,
        nif: nonEmpty(document.customer_nif),
        addressLines: addressLinesOf({
          address: document.customer_address,
          postalCode: document.customer_postal_code,
          city: document.customer_city,
          province: document.customer_province,
          country: document.customer_country,
        }),
      }
    : null

  const contact = [nonEmpty(tenant.email), nonEmpty(tenant.phone)].filter(Boolean).join(' · ') || null

  return {
    isDraft,
    title,
    kind,
    dueLabel: kind === 'quote' ? 'Válido hasta' : 'Vencimiento',
    valued,
    rectification,
    numberLabel: isDraft || !document.full_number ? 'Borrador' : document.full_number,
    series: isDraft ? null : seriesOf(document.full_number),
    issueDate: issueDate ? formatDateOnly(issueDate) : null,
    operationDate: operationDate ? formatDateOnly(operationDate) : null,
    dueDate: document.due_date ? formatDateOnly(document.due_date) : null,
    issuer: {
      name: tenant.legal_name,
      nif: tenant.nif,
      addressLines: addressLinesOf({
        address: tenant.address_line,
        postalCode: tenant.postal_code,
        city: tenant.city,
        province: tenant.province,
        country: tenant.country,
      }),
      contact,
    },
    recipient,
    lines: lines.map((line) => ({
      description: line.description,
      quantity: quantityFormat.format(line.quantity),
      unitPrice: valued ? money(line.unit_price) : '',
      discount: !valued ? '' : line.discount_pct > 0 ? percent(line.discount_pct) : '—',
      vatRate: valued ? percent(line.vat_rate) : '',
      amount: valued ? money(line.line_base ?? 0) : '',
      heading: isHeadingLine({ quantity: line.quantity, unit_price: line.unit_price }),
    })),
    breakdown: !valued ? [] : breakdown.map((row) => {
      const surchargeRate = Number(row.surcharge_rate ?? 0)
      const surchargeAmount = Number(row.surcharge_amount ?? 0)
      return {
        base: money(Number(row.base ?? 0)),
        vatRate: percent(Number(row.vat_rate ?? 0)),
        vatAmount: money(Number(row.vat_amount ?? 0)),
        surcharge:
          surchargeRate > 0 || surchargeAmount > 0
            ? { rate: percent(surchargeRate), amount: money(surchargeAmount) }
            : null,
      }
    }),
    totals: {
      taxBase: money(Number(document.tax_base)),
      vatTotal: money(Number(document.vat_total)),
      surchargeTotal: surchargeTotal > 0 ? money(surchargeTotal) : null,
      irpf: hasIrpf ? { rate: percent(Number(document.irpf_rate)), amount: money(Number(document.irpf_amount)) } : null,
      total: money(Number(document.total)),
      vatIncludedNote: kind === 'invoice' && isSimplified ? 'IVA incluido' : null,
    },
    notes: nonEmpty(document.notes),
    footer: options.template ? options.template.footerText : nonEmpty(tenant.document_footer),
    brandColor: options.template
      ? options.template.accentColor
      : tenant.brand_color && HEX.test(tenant.brand_color)
        ? tenant.brand_color
        : DEFAULT_BRAND,
    hasLogo: options.hasLogo === true,
    marginsPt: options.template?.marginsPt ?? {
      top: mmToPt(DEFAULT_MARGINS_MM.top),
      bottom: mmToPt(DEFAULT_MARGINS_MM.bottom),
      left: mmToPt(DEFAULT_MARGINS_MM.left),
      right: mmToPt(DEFAULT_MARGINS_MM.right),
    },
  }
}
