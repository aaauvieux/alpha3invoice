import type { InputHTMLAttributes, ReactNode } from 'react'

export const inputClass =
  'block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900/10 aria-[invalid=true]:border-red-600'

type FieldProps = {
  id: string
  label: string
  errors?: string[]
  hint?: ReactNode
  /** Clases del contenedor (p. ej. para ocupar dos columnas). */
  className?: string
} & InputHTMLAttributes<HTMLInputElement>

export function Field({ id, label, errors, hint, className = '', ...inputProps }: FieldProps) {
  const error = errors?.[0]
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label htmlFor={id} className="block text-sm font-medium text-zinc-800">
        {label}
      </label>
      <input
        id={id}
        name={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={inputClass}
        {...inputProps}
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-red-700">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-zinc-500">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
