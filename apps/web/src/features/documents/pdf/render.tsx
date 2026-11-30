import 'server-only'
import { renderToBuffer } from '@react-pdf/renderer'
import { InvoiceDocument, type ImageAsset } from './invoice-document'
import type { InvoicePdfModel } from './model'

export type InvoiceRenderAssets = {
  logo: ImageAsset | null
  background: ImageAsset | null
}

// Genera el PDF en memoria. Sólo en Node.js (runtime nodejs de la ruta).
export async function renderInvoicePdf(model: InvoicePdfModel, assets: InvoiceRenderAssets): Promise<Buffer> {
  return renderToBuffer(<InvoiceDocument model={model} logo={assets.logo} background={assets.background} />)
}
