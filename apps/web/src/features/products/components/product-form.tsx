'use client'

import Link from 'next/link'
import { useActionState, useState, type ReactNode } from 'react'
import { Alert } from '@/components/ui/alert'
import { inputClass } from '@/components/ui/field'
import { SubmitButton } from '@/components/ui/submit-button'
import { formatCurrency } from '@/lib/format'
import { parseDecimal } from '@/lib/parse-decimal'
import { createProduct, updateProduct } from '../actions'
import { previewPrices } from '../pricing'
import { NEW_CATEGORY, OTHER_UNIT, UNIT_OPTIONS } from '../schema'
import type { ProductFormState } from '../state'

export type CategoryOption = { id: string; name: string; active: boolean }
export type SupplierOption = { id: string; legal_name: string }
export type VatOption = { id: string; label: string; rate: number }

type ProductFormProps = {
  mode: 'create' | 'edit'
  id?: string
  defaults: Record<string, string>
  categories: CategoryOption[]
  suppliers: SupplierOption[]
  vatRates: VatOption[]
}

export function ProductForm({ mode, id, defaults, categories, suppliers, vatRates }: ProductFormProps) {
  const action = mode === 'create' ? createProduct : updateProduct
  const [state, formAction] = useActionState<ProductFormState, FormData>(action, null)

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
    <form action={formAction} className="space-y-8" noValidate>
      {id ? <input type="hidden" name="id" value={id} /> : null}
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}

      <Section title="Datos del producto">
        <TextField id="name" label="Nombre" required errors={errors('name')} defaultValue={value('name')} className="sm:col-span-2" />
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="description" className="block text-sm font-medium text-zinc-800">
            Descripción
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            maxLength={2000}
            defaultValue={value('description')}
            aria-invalid={Boolean(errors('description'))}
            className={inputClass}
          />
          {errors('description') ? <FieldError message={errors('description')?.[0]} /> : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="unit" className="block text-sm font-medium text-zinc-800">
            Unidad
          </label>
          <select
            id="unit"
            name="unit"
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
            className={inputClass}
          >
            <option value="">Sin unidad</option>
            {UNIT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
            <option value={OTHER_UNIT}>Otra…</option>
          </select>
        </div>
        {unit === OTHER_UNIT ? (
          <TextField id="unit_other" label="Otra unidad" errors={errors('unit_other')} defaultValue={value('unit_other')} />
        ) : null}
      </Section>

      <Section title="Precio">
        <TextField
          id="unit_price"
          label="Precio sin IVA (€)"
          required
          inputMode="decimal"
          placeholder="0,00"
          errors={errors('unit_price')}
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          hint="Admite 1.234,56 o 1234.56. Hasta 4 decimales."
        />
        <div className="space-y-1.5">
          <label htmlFor="vat_rate" className="block text-sm font-medium text-zinc-800">
            IVA
          </label>
          <select
            id="vat_rate"
            name="vat_rate"
            value={vat}
            onChange={(event) => setVat(event.target.value)}
            aria-invalid={Boolean(errors('vat_rate'))}
            className={inputClass}
          >
            {vatRates.map((rate) => (
              <option key={rate.id} value={String(rate.rate)}>
                {rate.label}
              </option>
            ))}
          </select>
          {errors('vat_rate') ? <FieldError message={errors('vat_rate')?.[0]} /> : null}
        </div>
        <TextField
          id="discount_pct"
          label="Descuento (%)"
          inputMode="decimal"
          errors={errors('discount_pct')}
          value={discount}
          onChange={(event) => setDiscount(event.target.value)}
        />

        <PricePreview preview={preview} className="sm:col-span-2" />
      </Section>

      <Section title="Clasificación">
        <div className="space-y-1.5">
          <label htmlFor="category_id" className="block text-sm font-medium text-zinc-800">
            Categoría
          </label>
          <select
            id="category_id"
            name="category_id"
            value={categoryChoice}
            onChange={(event) => setCategoryChoice(event.target.value)}
            aria-invalid={Boolean(errors('category_id'))}
            className={inputClass}
          >
            <option value="">Sin categoría</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
                {category.active ? '' : ' (inactiva)'}
              </option>
            ))}
            <option value={NEW_CATEGORY}>Nueva categoría…</option>
          </select>
          {errors('category_id') ? <FieldError message={errors('category_id')?.[0]} /> : null}
        </div>
        {isNewCategory ? (
          <TextField
            id="new_category_name"
            label="Nombre de la nueva categoría"
            required
            errors={errors('new_category_name')}
            defaultValue={value('new_category_name')}
          />
        ) : null}

        {suppliers.length > 0 ? (
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="supplier_id" className="block text-sm font-medium text-zinc-800">
              Proveedor
            </label>
            <select
              id="supplier_id"
              name="supplier_id"
              defaultValue={value('supplier_id')}
              aria-invalid={Boolean(errors('supplier_id'))}
              className={inputClass}
            >
              <option value="">Sin proveedor</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.legal_name}
                </option>
              ))}
            </select>
            {errors('supplier_id') ? <FieldError message={errors('supplier_id')?.[0]} /> : null}
          </div>
        ) : null}
      </Section>

      <Section title="Identificación y stock">
        <TextField id="sku" label="SKU" defaultValue={value('sku')} errors={errors('sku')} hint="Código interno, opcional." />
        <TextField
          id="barcode"
          label="Código de barras"
          inputMode="numeric"
          defaultValue={value('barcode')}
          errors={errors('barcode')}
          hint="Sólo dígitos, hasta 14."
        />
        <TextField
          id="min_stock"
          label="Stock mínimo"
          inputMode="decimal"
          defaultValue={value('min_stock')}
          errors={errors('min_stock')}
        />
        <label className="flex items-center gap-3 self-end pb-2 text-sm font-medium text-zinc-800">
          <input type="checkbox" name="active" defaultChecked={value('active') === 'on'} className="size-4 accent-zinc-900" />
          Producto activo
        </label>
      </Section>

      <div className="flex flex-col-reverse gap-3 border-t border-zinc-200 pt-6 sm:flex-row sm:justify-end">
        <Link
          href={mode === 'edit' && id ? `/productos/${id}` : '/productos'}
          className="inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
        >
          Cancelar
        </Link>
        <div className="sm:w-48">
          <SubmitButton pendingLabel="Guardando…">{mode === 'create' ? 'Crear producto' : 'Guardar cambios'}</SubmitButton>
        </div>
      </div>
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

function PricePreview({
  preview,
  className = '',
}: {
  preview: ReturnType<typeof buildPreview>
  className?: string
}) {
  return (
    <div className={`grid gap-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4 sm:grid-cols-2 ${className}`} aria-live="polite">
      <div>
        <p className="text-sm text-zinc-500">Precio con descuento, sin IVA</p>
        <p className="text-lg font-semibold tabular-nums text-zinc-900">
          {preview ? formatCurrency(preview.netPrice) : '—'}
        </p>
      </div>
      <div>
        <p className="text-sm text-zinc-500">Precio con descuento e IVA</p>
        <p className="text-lg font-semibold tabular-nums text-zinc-900">
          {preview ? formatCurrency(preview.grossPrice) : '—'}
        </p>
      </div>
    </div>
  )
}

function TextField({
  id,
  label,
  errors,
  className = '',
  hint,
  required,
  ...inputProps
}: {
  id: string
  label: string
  errors?: string[]
  className?: string
  hint?: string
  required?: boolean
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const error = errors?.[0]
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label htmlFor={id} className="block text-sm font-medium text-zinc-800">
        {label}
      </label>
      <input
        id={id}
        name={id}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={inputClass}
        {...inputProps}
      />
      {error ? <FieldError message={error} id={`${id}-error`} /> : hint ? <p id={`${id}-hint`} className="text-sm text-zinc-500">{hint}</p> : null}
    </div>
  )
}

function FieldError({ message, id }: { message?: string; id?: string }) {
  return (
    <p id={id} className="text-sm text-red-700">
      {message}
    </p>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-4 text-sm font-semibold text-zinc-900">{title}</legend>
      <div className="grid gap-5 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}
