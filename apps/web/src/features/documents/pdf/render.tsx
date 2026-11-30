import 'server-only'
import { renderToBuffer } from '@react-pdf/renderer'
import { InvoiceDocument, type LogoAsset } from './invoice-document'
import type { InvoicePdfModel } from './model'

// Genera el PDF en memoria. Sólo en Node.js (runtime nodejs de la ruta).
export async function renderInvoicePdf(model: InvoicePdfModel, logo: LogoAsset | null): Promise<Buffer> {
  return renderToBuffer(<InvoiceDocument model={model} logo={logo} />)
}
