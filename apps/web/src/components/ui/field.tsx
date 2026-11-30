import type { InputHTMLAttributes, ReactNode } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

// Clases de campo para elementos no envueltos por Field (p. ej. select nativo o textarea).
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
