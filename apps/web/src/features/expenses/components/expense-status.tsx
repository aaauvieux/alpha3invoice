// Estado de un gasto: pendiente de revisar (ámbar) o confirmado (verde).
export function ExpenseStatusBadge({ status }: { status: string }) {
  if (status === 'confirmed') {
    return (
      <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
        Confirmado
      </span>
    )
  }
  return (
    <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-400/15 dark:text-amber-200">
      Pendiente de revisar
    </span>
  )
}

// Origen del gasto: lectura con IA o alta manual.
export function ExpenseSourceTag({ source }: { source: string }) {
  return (
    <span className="inline-flex rounded-md border border-border px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
      {source === 'ai' ? 'IA' : 'Manual'}
    </span>
  )
}
