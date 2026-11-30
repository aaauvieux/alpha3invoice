'use client'

import { useActionFeedback } from '@/lib/action-feedback'
import { CheckboxField } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useGuardOnSuccess } from '@/components/ui/form-guard'
import { useActionState, useEffect, useState } from 'react'
import { Alert } from '@/components/ui/alert'
import { SubmitButton } from '@/components/ui/submit-button'
import { saveTemplateSettings } from '../actions'
import { FOOTER_MAX_LENGTH, MARGIN_MAX_MM, MARGIN_MIN_MM, parseMm } from '../schema'
import { isHexColor, type DocType } from '../template'

type TemplateEditorInitial = {
  top: number
  bottom: number
  left: number
  right: number
  accent: string | null
  footer: string | null
  showLogo: boolean
}

type Props = {
  docType: DocType
  // Motivo por el que el formulario es de sólo lectura; null si se puede editar.
  readOnlyMessage: string | null
  initial: TemplateEditorInitial
  // Color que se usa si el campo de acento queda vacío (marca o neutro).
  accentFallback: string
}

type Margins = { top: string; bottom: string; left: string; right: string }

const PREVIEW_DELAY_MS = 600
const PREVIEW_PATH = '/configuracion/documentos/preview'

// Query de la vista previa con los valores del formulario. null si algún valor no es válido todavía.
function previewQuery(docType: DocType, margins: Margins, accent: string, footer: string, showLogo: boolean): string | null {
  const top = parseMm(margins.top)
  const bottom = parseMm(margins.bottom)
  const left = parseMm(margins.left)
  const right = parseMm(margins.right)
  if (top === null || bottom === null || left === null || right === null) return null
  if (accent !== '' && !isHexColor(accent)) return null
  if (footer.length > FOOTER_MAX_LENGTH) return null

  const params = new URLSearchParams({
    doc_type: docType,
    top: String(top),
    bottom: String(bottom),
    left: String(left),
    right: String(right),
    accent,
    footer,
    logo: showLogo ? '1' : '0',
  })
  return params.toString()
}

export function TemplateEditor({ docType, readOnlyMessage, initial, accentFallback }: Props) {
  const [margins, setMargins] = useState<Margins>({
    top: String(initial.top),
    bottom: String(initial.bottom),
    left: String(initial.left),
    right: String(initial.right),
  })
  const [accent, setAccent] = useState(initial.accent ?? '')
  const [footer, setFooter] = useState(initial.footer ?? '')
  const [showLogo, setShowLogo] = useState(initial.showLogo)
  const [state, formAction] = useActionState(saveTemplateSettings, null)
  useActionFeedback(state)
  useGuardOnSuccess(state)

  const [previewSrc, setPreviewSrc] = useState(() => {
    const query = previewQuery(docType, margins, accent, footer, showLogo)
    return query ? `${PREVIEW_PATH}?${query}` : null
  })
  const currentQuery = previewQuery(docType, margins, accent, footer, showLogo)

  // Vista previa en vivo: espera 600 ms tras la última tecla. Si los valores no son válidos, conserva la última vista.
  useEffect(() => {
    if (!currentQuery) return
    const timer = setTimeout(() => setPreviewSrc(`${PREVIEW_PATH}?${currentQuery}`), PREVIEW_DELAY_MS)
    return () => clearTimeout(timer)
  }, [currentQuery])

  const setMargin = (key: keyof Margins) => (value: string) => setMargins((current) => ({ ...current, [key]: value }))
  const fieldError = (name: string) => state?.fieldErrors?.[name]?.[0]
  const disabled = readOnlyMessage !== null

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <form action={formAction} className="space-y-6">
        <input type="hidden" name="doc_type" value={docType} />

        <fieldset disabled={disabled} className="space-y-6 disabled:opacity-70">
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-zinc-900">Márgenes del contenido</h3>
            <MarginField
              name="margin_top_mm"
              label="Superior"
              value={margins.top}
              onChange={setMargin('top')}
              error={fieldError('margin_top_mm')}
            />
            <MarginField
              name="margin_bottom_mm"
              label="Inferior"
              value={margins.bottom}
              onChange={setMargin('bottom')}
              error={fieldError('margin_bottom_mm')}
            />
            <MarginField
              name="margin_left_mm"
              label="Izquierdo"
              value={margins.left}
              onChange={setMargin('left')}
              error={fieldError('margin_left_mm')}
            />
            <MarginField
              name="margin_right_mm"
              label="Derecho"
              value={margins.right}
              onChange={setMargin('right')}
              error={fieldError('margin_right_mm')}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="accent_color" className="block text-sm font-medium text-zinc-800">
              Color de acento
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="color"
                aria-label="Selector de color de acento"
                value={isHexColor(accent) ? accent.toLowerCase() : accentFallback.toLowerCase()}
                onChange={(event) => setAccent(event.target.value)}
                className="h-9 w-12 cursor-pointer rounded-md border border-zinc-300 bg-white p-1"
              />
              <Input
                id="accent_color"
                name="accent_color"
                value={accent}
                onChange={(event) => setAccent(event.target.value)}
                placeholder={accentFallback}
                aria-invalid={Boolean(fieldError('accent_color'))}
                className="w-32 font-mono"
              />
              {accent ? (
                <button
                  type="button"
                  onClick={() => setAccent('')}
                  className="text-sm font-medium text-zinc-600 underline-offset-4 hover:text-zinc-900 hover:underline"
                >
                  Usar color de marca
                </button>
              ) : null}
            </div>
            {fieldError('accent_color') ? (
              <p className="text-sm text-red-700">{fieldError('accent_color')}</p>
            ) : (
              <p className="text-sm text-zinc-500">Vacío: se usa el color de marca de la empresa o el neutro.</p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="footer_text" className="block text-sm font-medium text-zinc-800">
              Texto de pie
            </label>
            <Textarea
              id="footer_text"
              name="footer_text"
              rows={3}
              maxLength={FOOTER_MAX_LENGTH}
              value={footer}
              onChange={(event) => setFooter(event.target.value)}
              aria-invalid={Boolean(fieldError('footer_text'))}
            />
            <div className="flex justify-between text-sm">
              {fieldError('footer_text') ? (
                <p className="text-red-700">{fieldError('footer_text')}</p>
              ) : (
                <p className="text-zinc-500">Vacío: se usa el pie general de la empresa.</p>
              )}
              <p className="shrink-0 text-zinc-500">
                {footer.length}/{FOOTER_MAX_LENGTH}
              </p>
            </div>
          </div>

          <CheckboxField id="show_logo" name="show_logo" label="Mostrar el logo de la empresa" checked={showLogo} onCheckedChange={setShowLogo} />
        </fieldset>

        {readOnlyMessage ? (
          <Alert tone="info">{readOnlyMessage}</Alert>
        ) : (
          <div className="space-y-3">
            {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
            {state?.success ? <Alert tone="success">{state.success}</Alert> : null}
            <div className="sticky bottom-0 z-10 -mx-4 flex justify-end border-t border-border bg-background/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:px-6">
              <div className="sm:w-56">
                <SubmitButton pendingLabel="Guardando…">Guardar plantilla</SubmitButton>
              </div>
            </div>
          </div>
        )}
      </form>

      <div className="space-y-3" data-guard-ignore>
        <p className="text-sm font-medium text-zinc-800">Vista previa</p>
        {previewSrc ? (
          <iframe
            key={docType}
            title="Vista previa del documento"
            src={previewSrc}
            className="h-[600px] w-full rounded-lg border border-zinc-200 bg-zinc-100"
          />
        ) : null}
        {currentQuery ? null : (
          <p className="text-sm text-amber-800">Hay valores no válidos: la vista previa muestra la última versión correcta.</p>
        )}
        <p className="text-xs text-zinc-500">
          Datos ficticios con el diseño de factura. Refleja los cambios sin guardar; el fondo es el guardado.
        </p>
      </div>
    </div>
  )
}

function MarginField({
  name,
  label,
  value,
  onChange,
  error,
}: {
  name: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
}) {
  const numeric = parseMm(value)
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={name} className="text-sm font-medium text-zinc-800">
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          <Input
            id={name}
            name={name}
            type="text"
            inputMode="decimal"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            aria-invalid={Boolean(error)}
            className="h-8 w-20 text-right font-mono tabular-nums"
          />
          <span className="text-sm text-zinc-500">mm</span>
        </div>
      </div>
      <input
        type="range"
        min={MARGIN_MIN_MM}
        max={MARGIN_MAX_MM}
        step={0.5}
        value={numeric ?? 0}
        onChange={(event) => onChange(event.target.value)}
        aria-label={`${label} (deslizador, mm)`}
        className="w-full accent-zinc-900"
      />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </div>
  )
}
