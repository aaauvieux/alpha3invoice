const STATUS: Record<string, { label: string; className: string }> = {
  draft: { label: 'Borrador', className: 'bg-amber-50 text-amber-800' },
  issued: { label: 'Emitida', className: 'bg-emerald-50 text-emerald-700' },
  accepted: { label: 'Aceptada', className: 'bg-emerald-50 text-emerald-700' },
  rejected: { label: 'Rechazada', className: 'bg-red-50 text-red-700' },
  cancelled: { label: 'Anulada', className: 'bg-zinc-100 text-zinc-600' },
}

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS[status] ?? { label: status, className: 'bg-zinc-100 text-zinc-600' }
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${style.className}`}>{style.label}</span>
  )
}

export function LegacyBadge() {
  return (
    <span className="inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">Histórico</span>
  )
}

export function invoiceTypeLabel(type: string | null): string {
  if (type === 'F2') return 'Simplificada (F2)'
  if (type === 'F1') return 'Completa (F1)'
  return '—'
}
