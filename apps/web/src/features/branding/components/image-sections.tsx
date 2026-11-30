'use client'

import { useActionFeedback } from '@/lib/action-feedback'
import { useActionState, useState, type ChangeEvent, type FormEvent } from 'react'
import { Alert } from '@/components/ui/alert'
import { SubmitButton } from '@/components/ui/submit-button'
import {
  importLegacyBackground,
  importLegacyLogo,
  removeBackground,
  uploadBackground,
  uploadLogo,
  type BrandingState,
} from '../actions'
import { MAX_UPLOAD_BYTES } from '../image-validation'
import type { DocType } from '../template'

// Estado de una imagen: nada, guardada en Storage privado o heredada (URL externa de la app anterior).
export type ImageKind = 'none' | 'stored' | 'legacy'

const ACCEPT = 'image/png,image/jpeg'
const SIZE_ERROR = 'La imagen supera los 10 MB.'

const secondaryButton =
  'inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60'

// Tamaño comprobado en cliente sólo para dar feedback temprano. El servidor valida siempre.
function useFileSizeGuard() {
  const [tooBig, setTooBig] = useState(false)
  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    setTooBig(Boolean(file && file.size > MAX_UPLOAD_BYTES))
  }
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (tooBig) event.preventDefault()
  }
  return { tooBig, onChange, onSubmit }
}

function ResultMessages({ state }: { state: BrandingState }) {
  if (!state) return null
  return (
    <div className="space-y-2">
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
      {state.warning ? <Alert tone="info">{state.warning}</Alert> : null}
    </div>
  )
}

export function BackgroundSection({ docType, canEdit, kind }: { docType: DocType; canEdit: boolean; kind: ImageKind }) {
  const [uploadState, uploadAction] = useActionState(uploadBackground, null)
  useActionFeedback(uploadState)
  const [removeState, removeAction] = useActionState(removeBackground, null)
  useActionFeedback(removeState)
  const [importState, importAction] = useActionState(importLegacyBackground, null)
  useActionFeedback(importState)
  const guard = useFileSizeGuard()

  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-600">
        {kind === 'stored'
          ? 'Fondo guardado: se dibuja a página completa detrás del contenido de cada página.'
          : kind === 'legacy'
            ? 'Fondo heredado de la app anterior.'
            : 'Sin fondo: el documento usa una página en blanco.'}
      </p>

      {kind === 'legacy' ? (
        <div className="space-y-3">
          <Alert tone="info">Imagen heredada de la app anterior</Alert>
          {canEdit ? (
            <form action={importAction}>
              <input type="hidden" name="doc_type" value={docType} />
              <SubmitButton pendingLabel="Importando…">Importar a almacenamiento privado</SubmitButton>
            </form>
          ) : null}
          <ResultMessages state={importState} />
        </div>
      ) : null}

      {canEdit ? (
        <>
          <form action={uploadAction} onSubmit={guard.onSubmit} className="space-y-3">
            <input type="hidden" name="doc_type" value={docType} />
            <div className="space-y-1.5">
              <label htmlFor={`background-${docType}`} className="block text-sm font-medium text-zinc-800">
                Subir fondo (PNG o JPEG, máximo 10 MB)
              </label>
              <input
                id={`background-${docType}`}
                type="file"
                name="file"
                accept={ACCEPT}
                required
                onChange={guard.onChange}
                className="block w-full text-sm text-zinc-700 file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-zinc-800 hover:file:bg-zinc-200"
              />
              {guard.tooBig ? <p className="text-sm text-red-700">{SIZE_ERROR}</p> : null}
              <p className="text-sm text-zinc-500">Se ajusta a A4 (2480 × 3508 px como máximo) y se guarda en JPEG.</p>
            </div>
            <div className="sm:w-56">
              <SubmitButton pendingLabel="Subiendo…">Subir fondo</SubmitButton>
            </div>
            <ResultMessages state={uploadState} />
          </form>

          {kind !== 'none' ? (
            <form action={removeAction} className="space-y-3">
              <input type="hidden" name="doc_type" value={docType} />
              <button type="submit" className={secondaryButton}>
                Quitar fondo
              </button>
              <ResultMessages state={removeState} />
            </form>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

export function LogoSection({ canEdit, kind }: { canEdit: boolean; kind: ImageKind }) {
  const [uploadState, uploadAction] = useActionState(uploadLogo, null)
  useActionFeedback(uploadState)
  const [importState, importAction] = useActionState(importLegacyLogo, null)
  useActionFeedback(importState)
  const guard = useFileSizeGuard()

  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-600">
        {kind === 'none'
          ? 'Sin logo. Se puede subir uno para todas las plantillas.'
          : 'Logo de la empresa. Se usa en todos los documentos donde esté activado.'}
      </p>

      {kind === 'legacy' ? (
        <div className="space-y-3">
          <Alert tone="info">Imagen heredada de la app anterior</Alert>
          {canEdit ? (
            <form action={importAction}>
              <SubmitButton pendingLabel="Importando…">Importar a almacenamiento privado</SubmitButton>
            </form>
          ) : null}
          <ResultMessages state={importState} />
        </div>
      ) : null}

      {canEdit ? (
        <form action={uploadAction} onSubmit={guard.onSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="logo-file" className="block text-sm font-medium text-zinc-800">
              {kind === 'none' ? 'Subir logo (PNG o JPEG, máximo 10 MB)' : 'Reemplazar logo (PNG o JPEG, máximo 10 MB)'}
            </label>
            <input
              id="logo-file"
              type="file"
              name="file"
              accept={ACCEPT}
              required
              onChange={guard.onChange}
              className="block w-full text-sm text-zinc-700 file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-zinc-800 hover:file:bg-zinc-200"
            />
            {guard.tooBig ? <p className="text-sm text-red-700">{SIZE_ERROR}</p> : null}
            <p className="text-sm text-zinc-500">Se ajusta a 1000 × 1200 px. Con transparencia se guarda en PNG; si no, en JPEG.</p>
          </div>
          <div className="sm:w-56">
            <SubmitButton pendingLabel="Subiendo…">{kind === 'none' ? 'Subir logo' : 'Reemplazar logo'}</SubmitButton>
          </div>
          <ResultMessages state={uploadState} />
        </form>
      ) : null}
    </div>
  )
}
