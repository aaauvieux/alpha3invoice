import { getActiveTenant } from '@/lib/tenant'
import { todayInMadrid } from '@/lib/dates'
import { loadTenantBranding } from '@/features/branding/queries'
import { docTypeSchema, templateSettingsSchema } from '@/features/branding/schema'
import {
  accentFallback,
  footerFallback,
  resolveTemplate,
  type ResolvedTemplate,
} from '@/features/branding/template'
import { mmToPt } from '@/features/branding/geometry'
import { renderTemplatePreview } from '@/features/documents/pdf/service'

// GET /configuracion/documentos/preview?doc_type=…&top=…&bottom=…&left=…&right=…&accent=…&footer=…&logo=1|0
// Vista previa con los valores del formulario (sin guardar) y los datos ficticios de la factura.
// Sólo lectura: no modifica nada. El fondo que se muestra es el guardado.
// (Sin export `runtime`: Cache Components no lo admite; esta ruta ya se ejecuta en Node.js.)
export async function GET(request: Request) {
  const active = await getActiveTenant()
  if (!active) return new Response('No autorizado', { status: 401 })
  const tenantId = active.tenant.id

  const params = new URL(request.url).searchParams
  const docType = docTypeSchema.safeParse(params.get('doc_type'))
  if (!docType.success) return new Response('Tipo de documento no válido', { status: 400 })

  const parsed = templateSettingsSchema.safeParse({
    doc_type: docType.data,
    margin_top_mm: params.get('top') ?? '',
    margin_bottom_mm: params.get('bottom') ?? '',
    margin_left_mm: params.get('left') ?? '',
    margin_right_mm: params.get('right') ?? '',
    accent_color: params.get('accent') ?? '',
    footer_text: params.get('footer') ?? '',
    show_logo: params.get('logo') === '1',
  })
  if (!parsed.success) return new Response('Parámetros no válidos', { status: 400 })
  const settings = parsed.data

  const branding = await loadTenantBranding(tenantId)
  const saved = resolveTemplate(settings.doc_type, branding.rows, branding.brand)
  const template: ResolvedTemplate = {
    ...saved,
    marginsMm: {
      top: settings.margin_top_mm,
      bottom: settings.margin_bottom_mm,
      left: settings.margin_left_mm,
      right: settings.margin_right_mm,
    },
    marginsPt: {
      top: mmToPt(settings.margin_top_mm),
      bottom: mmToPt(settings.margin_bottom_mm),
      left: mmToPt(settings.margin_left_mm),
      right: mmToPt(settings.margin_right_mm),
    },
    accentColor: settings.accent_color ?? accentFallback(branding.brand),
    footerText: settings.footer_text ?? footerFallback(branding.brand),
    showLogo: settings.show_logo,
  }

  try {
    const buffer = await renderTemplatePreview(tenantId, template, todayInMadrid())
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'inline; filename="vista-previa.pdf"',
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('template preview', error)
    return new Response('No se pudo generar la vista previa.', { status: 500 })
  }
}
