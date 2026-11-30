'use client'

import type { ReactNode } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatMoneyOnBlur } from '@/lib/money-input'
import { cn } from '@/lib/utils'

export type MoneyFieldProps = {
  id: string
  label: string
  // Texto tal cual lo escribe el usuario. El servidor lo interpreta con parseDecimal.
  value: string
  onChange: (raw: string) => void
  // Nombre para formularios nativos (FormData). Opcional si el valor se controla en cliente.
  name?: string
  // Decimales al salir del campo: mínimo 2, máximo 4 (precios). Cobros: 2.
  maxDecimals?: number
  errors?: string[]
  hint?: ReactNode
  required?: boolean
  disabled?: boolean
  className?: string
  placeholder?: string
}

// Importe o porcentaje decimal: alineado a la derecha, cifras tabulares y formato es-ES al salir del campo.
export function MoneyField({
  id,
  label,
  value,
  onChange,
  name,
  maxDecimals = 4,
  errors,
  hint,
  required,
  disabled,
  className,
  placeholder,
}: MoneyFieldProps) {
  const error = errors?.[0]
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className={cn('flex flex-col gap-1.5', className)} data-invalid={error ? '' : undefined}>
      <Label htmlFor={id}>
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </Label>
      <Input
        id={id}
        name={name ?? id}
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => onChange(formatMoneyOnBlur(value, { min: 2, max: maxDecimals }))}
        className="text-right font-mono tabular-nums"
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
