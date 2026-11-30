'use client'

import { useActionFeedback } from '@/lib/action-feedback'
import Link from 'next/link'
import { useActionState, useRef, useState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Field, SelectField, SwitchField, TextareaField } from '@/components/ui/field'
import { FormActionBar, FormErrorSummary, FormSection, useFocusFirstInvalid, useUnsavedChanges } from '@/components/ui/form-layout'
import { MoneyField } from '@/components/ui/money-input'
import { formatCurrency } from '@/lib/format'
import { parseDecimal } from '@/lib/parse-decimal'
import { createProduct, updateProduct } from '../actions'
import { previewPrices } from '../pricing'
import { NEW_CATEGORY, OTHER_UNIT, UNIT_OPTIONS } from '../schema'
import type { ProductFormState } from '../state'

type CategoryOption = { id: string; name: string; active: boolean }
type SupplierOption = { id: string; legal_name: string }
type VatOption = { id: string; label: string; rate: number }

type ProductFormProps = {
  mode: 'create' | 'edit'
  id?: string
  defaults: Record<string, string>
  categories: CategoryOption[]
  suppliers: SupplierOption[]
  vatRates: VatOption[]
}

const LABELS: Record<string, string> = {
  name: 'Nombre',
  description: 'Descripción',
  unit_other: 'Otra unidad',
  unit_price: 'Precio sin IVA',
  vat_rate: 'IVA',
  discount_pct: 'Descuento',
  category_id: 'Categoría',
  new_category_name: 'Nombre de la nueva categoría',
  supplier_id: 'Proveedor',
  sku: 'SKU',
  barcode: 'Código de barras',
  min_stock: 'Stock mínimo',
}

export function ProductForm({ mode, id, defaults, categories, suppliers, vatRates }: ProductFormProps) {
  const action = mode === 'create' ? createProduct : updateProduct
  const [state, formAction] = useActionState<ProductFormState, FormData>(action, null)
  useActionFeedback(state)
  const formRef = useRef<HTMLFormElement>(null)
  useUnsavedChanges(formRef)
  useFocusFirstInvalid(formRef, state?.fieldErrors)

  const value = (name: string) => state?.values?.[name] ?? defaults[name] ?? ''
  const errors = (name: string) => state?.fieldErrors?.[name]

  // Campos que alimentan la vista previa: controlados para que se actualice al escribir.
  const [price, setPrice] = useState(value('unit_price'))
  const [discount, setDiscount] = useState(value('discount_pct') || '0')
  const [vat, setVat] = useState(value('vat_rate') || '21')
  const [unit, setUnit] = useState(value('unit'))
  const [categoryChoice, setCategoryChoice] = useState(value('category_id'))

  const preview = buildPreview(price, discount, vat)
  const isNewCategory = categoryChoice === NEW_CATEGORY

  return (
    <form ref={formRef} action={formAction} className="space-y-6" noValidate>
      {id ? <input type="hidden" name="id" value={id} /> : null}
      <FormErrorSummary errors={state?.fieldErrors} labels={LABELS} />
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}

      <FormSection title="Información" description="Cómo aparece el producto en tus facturas y presupuestos.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="name" label="Nombre" required defaultValue={value('name')} errors={errors('name')} className="sm:col-span-2" />
          <TextareaField
            id="description"
            label="Descripción"
            rows={3}
            maxLength={2000}
            defaultValue={value('description')}
            errors={errors('description')}
            className="sm:col-span-2"
          />
          <SelectField
            id="unit"
            name="unit"
            label="Unidad"
            value={unit}
            onValueChange={setUnit}
            options={[
              { value: '', label: 'Sin unidad' },
              ...UNIT_OPTIONS.map((option) => ({ value: option, label: option })),
              { value: OTHER_UNIT, label: 'Otra…' },
            ]}
          />
          {unit === OTHER_UNIT ? (
            <Field id="unit_other" label="Otra unidad" errors={errors('unit_other')} defaultValue={value('unit_other')} />
          ) : null}
          <SelectField
            id="category_id"
            name="category_id"
            label="Categoría"
            value={categoryChoice}
            onValueChange={setCategoryChoice}
            errors={errors('category_id')}
            options={[
              { value: '', label: 'Sin categoría' },
              ...categories.map((category) => ({ value: category.id, label: `${category.name}${category.active ? '' : ' (inactiva)'}` })),
              { value: NEW_CATEGORY, label: 'Nueva categoría…' },
            ]}
          />
          {isNewCategory ? (
            <Field id="new_category_name" label="Nombre de la nueva categoría" required errors={errors('new_category_name')} defaultValue={value('new_category_name')} />
          ) : null}
          <SelectField
            id="supplier_id"
            name="supplier_id"
            label="Proveedor"
            defaultValue={value('supplier_id')}
            errors={errors('supplier_id')}
            className="sm:col-span-2"
            hint={
              <span>
                ¿No aparece? <Link href="/proveedores/nuevo" className="underline underline-offset-4 hover:text-foreground">Nuevo proveedor</Link>
              </span>
            }
            options={[{ value: '', label: 'Sin proveedor' }, ...suppliers.map((supplier) => ({ value: supplier.id, label: supplier.legal_name }))]}
          />
        </div>
      </FormSection>

      <FormSection title="Precio e impuestos">
        <div className="grid gap-5 sm:grid-cols-2">
          <MoneyField
            id="unit_price"
            label="Precio sin IVA (€)"
            required
            placeholder="0,00"
            errors={errors('unit_price')}
            value={price}
            onChange={setPrice}
            hint="Admite 1.234,56 o 1234.56. Hasta 4 decimales."
          />
          <SelectField
            id="vat_rate"
            label="IVA"
            name="vat_rate"
            value={vat}
            onValueChange={setVat}
            errors={errors('vat_rate')}
            options={vatRates.map((rate) => ({ value: String(rate.rate), label: rate.label }))}
          />
          <MoneyField
            id="discount_pct"
            label="Descuento (%)"
            errors={errors('discount_pct')}
            value={discount}
            onChange={setDiscount}
          />
          <PricePreview preview={preview} className="sm:col-span-2" />
        </div>
      </FormSection>

      <FormSection title="Catálogo e inventario">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="sku" label="SKU" defaultValue={value('sku')} errors={errors('sku')} hint="Código interno, opcional." />
          <Field
            id="barcode"
            label="Código de barras"
            inputMode="numeric"
            defaultValue={value('barcode')}
            errors={errors('barcode')}
            hint="Sólo dígitos, hasta 14."
          />
          <Field id="min_stock" label="Stock mínimo" inputMode="decimal" defaultValue={value('min_stock')} errors={errors('min_stock')} />
          <SwitchField id="active" name="active" label="Producto activo" defaultChecked={value('active') === 'on'} className="self-end" />
        </div>
      </FormSection>

      <FormActionBar
        cancelHref={mode === 'edit' && id ? `/productos/${id}` : '/productos'}
        submitLabel={mode === 'create' ? 'Crear producto' : 'Guardar cambios'}
      />
    </form>
  )
}

function buildPreview(price: string, discount: string, vat: string) {
  const p = parseDecimal(price)
  const d = parseDecimal(discount)
  const v = parseDecimal(vat)
  if (!p.ok || !v.ok) return null
  const discountPct = d.ok ? d.value : 0
  if (discountPct > 100) return null
  return previewPrices({ unitPrice: p.value, discountPct, vatRate: v.value })
}

function PricePreview({ preview, className = '' }: { preview: ReturnType<typeof buildPreview>; className?: string }) {
  return (
    <div className={`grid gap-4 rounded-lg border border-border bg-muted/40 p-4 sm:grid-cols-2 ${className}`} aria-live="polite">
      <div>
        <p className="text-sm text-muted-foreground">Precio con descuento, sin IVA</p>
        <p className="num text-lg font-semibold text-foreground">{preview ? formatCurrency(preview.netPrice) : '—'}</p>
      </div>
      <div>
        <p className="text-sm text-muted-foreground">Precio con descuento e IVA</p>
        <p className="num text-lg font-semibold text-foreground">{preview ? formatCurrency(preview.grossPrice) : '—'}</p>
      </div>
    </div>
  )
}
