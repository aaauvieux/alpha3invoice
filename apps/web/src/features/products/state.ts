// Estados de formulario compartidos por las server actions y los componentes cliente.

export type ProductFormState = {
  error?: string
  fieldErrors?: Record<string, string[]>
  values?: Record<string, string>
} | null

export type CategoryFormState = {
  error?: string
  fieldErrors?: Record<string, string[]>
  success?: string
  values?: Record<string, string>
} | null
