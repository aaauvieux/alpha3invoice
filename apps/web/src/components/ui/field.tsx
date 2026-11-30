import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { NONE_VALUE } from '@/lib/none'
import { cn } from '@/lib/utils'

// Clases de campo para elementos nativos no envueltos (p. ej. select nativo). Los campos nuevos usan los controles de shadcn.
export const inputClass =
  'block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/30 aria-[invalid=true]:border-destructive disabled:cursor-not-allowed disabled:opacity-60'

type FieldProps = {
  id: string
  label: string
  errors?: string[]
  hint?: ReactNode
  /** Clases del contenedor (p. ej. para ocupar dos columnas). */
  className?: string
} & InputHTMLAttributes<HTMLInputElement>

// Campo de formulario: etiqueta arriba, error o ayuda debajo. Mantiene su API para los formularios existentes.
export function Field({ id, label, errors, hint, className, disabled, ...inputProps }: FieldProps) {
  const error = errors?.[0]
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div
      className={cn('flex flex-col gap-1.5', className)}
      data-invalid={error ? '' : undefined}
      data-disabled={disabled ? '' : undefined}
    >
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={id}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        {...inputProps}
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

type TextareaFieldProps = {
  id: string
  label: string
  errors?: string[]
  hint?: ReactNode
  className?: string
} & TextareaHTMLAttributes<HTMLTextAreaElement>

export function TextareaField({ id, label, errors, hint, className, disabled, rows = 4, ...textareaProps }: TextareaFieldProps) {
  const error = errors?.[0]
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className={cn('flex flex-col gap-1.5', className)} data-invalid={error ? '' : undefined}>
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        name={id}
        rows={rows}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        {...textareaProps}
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

export type SelectOption = { value: string; label: string }

type SelectFieldProps = {
  id: string
  label: string
  options: SelectOption[]
  name?: string
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  placeholder?: string
  errors?: string[]
  hint?: ReactNode
  required?: boolean
  disabled?: boolean
  className?: string
}

// Desplegable de shadcn. Con "name" envía su valor en formularios nativos (Radix mantiene un select oculto).
export function SelectField({
  id,
  label,
  options,
  name,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  errors,
  hint,
  required,
  disabled,
  className,
}: SelectFieldProps) {
  const error = errors?.[0]
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  // Opción vacía ('') -> centinela: shadcn Select no admite valor vacío. Al enviar, los esquemas lo convierten (lib/none.ts).
  const toRadix = (v: string | undefined) => (v === undefined ? undefined : v === '' ? NONE_VALUE : v)
  return (
    <div className={cn('flex flex-col gap-1.5', className)} data-invalid={error ? '' : undefined}>
      <Label htmlFor={id}>
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </Label>
      <Select
        name={name ?? id}
        value={toRadix(value)}
        defaultValue={toRadix(defaultValue)}
        onValueChange={onValueChange ? (next) => onValueChange(next === NONE_VALUE ? '' : next) : undefined}
        required={required}
        disabled={disabled}
      >
        <SelectTrigger id={id} aria-invalid={Boolean(error)} aria-describedby={describedBy} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value || NONE_VALUE} value={option.value || NONE_VALUE}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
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

type ToggleProps = {
  id: string
  name?: string
  label: string
  description?: ReactNode
  defaultChecked?: boolean
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  className?: string
}

// Interruptor con etiqueta. Envía "on" cuando está activo.
export function SwitchField({ id, name, label, description, defaultChecked, checked, onCheckedChange, disabled, className }: ToggleProps) {
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <div className="space-y-0.5">
        <Label htmlFor={id}>{label}</Label>
        {description ? <p id={`${id}-desc`} className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      <Switch
        id={id}
        name={name ?? id}
        defaultChecked={defaultChecked}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-describedby={description ? `${id}-desc` : undefined}
      />
    </div>
  )
}

// Casilla con etiqueta. Envía "on" cuando está marcada.
export function CheckboxField({ id, name, label, description, defaultChecked, checked, onCheckedChange, disabled, className }: ToggleProps) {
  return (
    <div className={cn('flex items-start gap-3', className)}>
      <Checkbox
        id={id}
        name={name ?? id}
        defaultChecked={defaultChecked}
        checked={checked}
        onCheckedChange={(value) => onCheckedChange?.(value === true)}
        disabled={disabled}
        className="mt-0.5"
      />
      <div className="space-y-0.5">
        <Label htmlFor={id}>{label}</Label>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
    </div>
  )
}
