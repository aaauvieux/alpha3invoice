'use client'

import { useActionFeedback } from '@/lib/action-feedback'
import { useActionState, useEffect, useRef, useState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Card } from '@/components/ui/card'
import { Field, SelectField } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit-button'
import { FormErrorSummary, useFocusFirstInvalid, useUnsavedChanges } from '@/components/ui/form-layout'
import { saveCompany, type CompanyState } from '../actions'

const LABELS: Record<string, string> = {
  legal_name: 'Razón social',
  trade_name: 'Nombre comercial',
  nif: 'NIF / CIF',
  entity_type: 'Tipo de entidad',
  default_irpf_rate: 'Retención IRPF por defecto',
  postal_code: 'Código postal',
  phone: 'Teléfono',
  email: 'Email',
}

export type CompanyDefaults = Record<string, string>

export type IrpfOption = { id: string; label: string; rate: number }

// Formulario de empresa. Los miembros lo ven en modo lectura; el aviso de NIF aparece al cambiarlo.
export function CompanyForm({
  defaults,
  initialNif,
  irpfRates,
  canEdit,
}: {
  defaults: CompanyDefaults
  initialNif: string
  irpfRates: IrpfOption[]
  canEdit: boolean
}) {
  const [state, formAction] = useActionState<CompanyState, FormData>(saveCompany, null)
  useActionFeedback(state)
  const formRef = useRef<HTMLFormElement>(null)
  const { markSaved } = useUnsavedChanges(formRef)
  useFocusFirstInvalid(formRef, state?.fieldErrors)
  const value = (name: string) => state?.values?.[name] ?? defaults[name] ?? ''
  const errors = (name: string) => state?.fieldErrors?.[name]

  const [entityType, setEntityType] = useState(value('entity_type') || 'empresa')
  const [nif, setNif] = useState(value('nif'))
  const nifChanged = nif.trim().toUpperCase() !== initialNif.trim().toUpperCase() && initialNif !== ''

  // Confirmación o error de la acción: toast además del aviso en el formulario.
  useEffect(() => {
    if (state?.success) markSaved('success')
  }, [state, markSaved])

  return (
    <form ref={formRef} action={formAction} className="space-y-6" noValidate>
      <FormErrorSummary errors={state?.fieldErrors} labels={LABELS} />
      {state?.error && !state.fieldErrors ? <Alert tone="error">{state.error}</Alert> : null}
      {!canEdit ? (
        <Alert tone="info">Tienes acceso de solo lectura. Solo el propietario o un administrador puede cambiar estos datos.</Alert>
      ) : null}

      <fieldset disabled={!canEdit} className="space-y-6">
        <Card className="space-y-5 p-6">
          <div>
            <h2 className="text-base font-semibold text-foreground">Datos fiscales</h2>
            <p className="text-sm text-muted-foreground">Aparecen en tus facturas y presupuestos.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="legal_name" label="Razón social" required defaultValue={value('legal_name')} errors={errors('legal_name')} className="sm:col-span-2" />
            <Field id="trade_name" label="Nombre comercial" defaultValue={value('trade_name')} errors={errors('trade_name')} hint="Opcional." />
            <div className="flex flex-col gap-1.5">
              <Field
                id="nif"
                label="NIF / CIF"
                required
                value={nif}
                onChange={(event) => setNif(event.target.value)}
                errors={errors('nif')}
                hint={nifChanged ? undefined : 'DNI, NIE o CIF de la empresa.'}
              />
              {nifChanged ? (
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  Los documentos ya emitidos conservan sus datos; los nuevos usarán el NIF actualizado.
                </p>
              ) : null}
            </div>
            <SelectField
              id="entity_type"
              name="entity_type"
              label="Tipo de entidad"
              value={entityType}
              onValueChange={setEntityType}
              errors={errors('entity_type')}
              options={[
                { value: 'empresa', label: 'Empresa' },
                { value: 'profesional', label: 'Profesional' },
              ]}
            />
            {entityType === 'profesional' ? (
              <SelectField
                id="default_irpf_rate"
                name="default_irpf_rate"
                label="Retención IRPF por defecto"
                defaultValue={value('default_irpf_rate')}
                errors={errors('default_irpf_rate')}
                options={[{ value: '', label: 'Sin retención' }, ...irpfRates.map((rate) => ({ value: String(rate.rate), label: rate.label }))]}
              />
            ) : null}
          </div>
        </Card>

        <Card className="space-y-5 p-6">
          <h2 className="text-base font-semibold text-foreground">Dirección</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="address_line" label="Dirección" defaultValue={value('address_line')} errors={errors('address_line')} className="sm:col-span-2" />
            <Field id="postal_code" label="Código postal" inputMode="numeric" defaultValue={value('postal_code')} errors={errors('postal_code')} />
            <Field id="city" label="Ciudad" defaultValue={value('city')} errors={errors('city')} />
            <Field id="province" label="Provincia" defaultValue={value('province')} errors={errors('province')} />
            <Field id="country" label="País" defaultValue={value('country')} errors={errors('country')} />
          </div>
        </Card>

        <Card className="space-y-5 p-6">
          <h2 className="text-base font-semibold text-foreground">Contacto</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="phone" label="Teléfono" type="tel" autoComplete="tel" defaultValue={value('phone')} errors={errors('phone')} />
            <Field id="email" label="Email" type="email" autoComplete="email" defaultValue={value('email')} errors={errors('email')} />
          </div>
        </Card>
      </fieldset>

      {canEdit ? (
        <div className="sticky bottom-0 z-10 -mx-4 flex justify-end border-t border-border bg-background/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:px-6">
          <div className="sm:w-48">
            <SubmitButton pendingLabel="Guardando…">Guardar cambios</SubmitButton>
          </div>
        </div>
      ) : null}
    </form>
  )
}
