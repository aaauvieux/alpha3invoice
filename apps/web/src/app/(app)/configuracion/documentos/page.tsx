import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ChevronLeft } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { BackgroundSection, LogoSection, type ImageKind } from '@/features/branding/components/image-sections'
import { CreditNoteToggleForm, DefaultVatForm } from '@/features/branding/components/settings-forms'
import { TemplateEditor } from '@/features/branding/components/template-editor'
import { DOC_TYPE_LABELS, DOC_TYPES_WITHOUT_PDF } from '@/features/branding/labels'
import { loadTenantBranding } from '@/features/branding/queries'
import { isDocType } from '@/features/branding/schema'
import {
  accentFallback,
  DEFAULT_MARGINS_MM,
  DOC_TYPES,
  type DocType,
  type TemplateRow,
} from '@/features/branding/template'
import { listTaxRates } from '@/features/documents/queries'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Documentos · Alpha3Invoice' }

type SearchParams = Promise<{ tipo?: string }>

export default function DocumentosPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <Documentos searchParams={searchParams} />
    </Suspense>
  )
}

const MEMBER_READ_ONLY = 'Solo el propietario o un administrador puede cambiar la configuración de documentos.'
const INHERITS_READ_ONLY = 'Esta rectificativa usa la plantilla de factura. Desmarca la casilla para personalizarla.'

// Ruta de Storage (privada) o URL externa heredada de la app anterior.
function kindOf(path: string | null | undefined): ImageKind {
  if (!path) return 'none'
  return /^https?:\/\//.test(path) ? 'legacy' : 'stored'
}

async function Documentos({ searchParams }: { searchParams: SearchParams }) {
  await connection()
  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id
  const canEdit = active.role !== 'member'

  const { tipo } = await searchParams
  const docType: DocType = tipo && isDocType(tipo) ? tipo : 'invoice'

  const [branding, vatRates] = await Promise.all([loadTenantBranding(tenantId), listTaxRates('vat')])

  const own = branding.rows.find((row) => row.doc_type === docType)
  // Rectificativa sin plantilla propia: se muestra y se usa la de factura.
  const inherits = docType === 'credit_note' && !own
  const shown: TemplateRow | undefined = own ?? (inherits ? branding.rows.find((row) => row.doc_type === 'invoice') : undefined)
  const editable = canEdit && !inherits

  const readOnlyMessage = !canEdit ? MEMBER_READ_ONLY : inherits ? INHERITS_READ_ONLY : null
  const backgroundKind = kindOf(shown?.background_path)
  const logoKind = kindOf(branding.logoPath)
  const rates = vatRates.map((rate) => ({ label: rate.label, rate: Number(rate.rate) }))

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-2">
        <Link href="/configuracion" className="inline-flex items-center gap-1 text-sm text-zinc-600 hover:text-zinc-900">
          <ChevronLeft className="size-4" aria-hidden />
          Configuración
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Documentos</h1>
        <p className="text-sm text-zinc-500">
          Plantillas de PDF por tipo de documento. Las facturas ya emitidas conservan el PDF que se generó al emitirlas.
        </p>
      </div>

      {!canEdit ? <Alert tone="info">Tienes acceso de solo lectura a esta configuración.</Alert> : null}

      <nav aria-label="Tipo de documento" className="flex flex-wrap gap-2">
        {DOC_TYPES.map((type) => {
          const current = type === docType
          return (
            <Link
              key={type}
              href={`/configuracion/documentos?tipo=${type}`}
              aria-current={current ? 'page' : undefined}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                current ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
              }`}
            >
              {DOC_TYPE_LABELS[type]}
            </Link>
          )
        })}
      </nav>

      {DOC_TYPES_WITHOUT_PDF.includes(docType) ? (
        <Alert tone="info">
          La plantilla de {DOC_TYPE_LABELS[docType].toLowerCase()} se guarda, pero la web todavía no genera este documento.
          Se aplicará cuando esté disponible.
        </Alert>
      ) : null}

      {docType === 'credit_note' ? (
        <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-base font-semibold text-zinc-900">Plantilla de la rectificativa</h2>
          <CreditNoteToggleForm usesInvoice={inherits} canEdit={canEdit} />
        </section>
      ) : null}

      <section className="space-y-5 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-base font-semibold text-zinc-900">Diseño</h2>
        <TemplateEditor
          key={docType}
          docType={docType}
          readOnlyMessage={readOnlyMessage}
          accentFallback={accentFallback(branding.brand)}
          initial={{
            top: shown?.margin_top_mm ?? DEFAULT_MARGINS_MM.top,
            bottom: shown?.margin_bottom_mm ?? DEFAULT_MARGINS_MM.bottom,
            left: shown?.margin_left_mm ?? DEFAULT_MARGINS_MM.left,
            right: shown?.margin_right_mm ?? DEFAULT_MARGINS_MM.right,
            accent: shown?.accent_color ?? null,
            footer: shown?.footer_text ?? null,
            showLogo: shown?.show_logo ?? true,
          }}
        />
      </section>

      <section className="space-y-5 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-base font-semibold text-zinc-900">Fondo de página</h2>
        <BackgroundSection docType={docType} canEdit={editable} kind={backgroundKind} />
      </section>

      <section className="space-y-5 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-base font-semibold text-zinc-900">Logo</h2>
        <LogoSection canEdit={canEdit} kind={logoKind} />
      </section>

      <section className="space-y-5 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-base font-semibold text-zinc-900">IVA por defecto</h2>
        <DefaultVatForm rates={rates} current={branding.defaultVatRate} canEdit={canEdit} />
      </section>
    </div>
  )
}
