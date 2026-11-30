import type { ReactNode } from 'react'
import { inputClass } from '@/components/ui/field'
import { PERIOD_LABELS, REPORT_PERIODS, type ReportPeriod } from '../range'
import type { ReportFilters } from '../filters'

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

// Barra de filtros en GET: los filtros viven en la URL. Sin JavaScript.
export function ReportFilterBar({
  basePath,
  filters,
  years,
  showCompare,
  periods = REPORT_PERIODS,
  actions,
}: {
  basePath: string
  filters: ReportFilters
  years: number[]
  showCompare: boolean
  periods?: readonly ReportPeriod[]
  actions?: ReactNode
}) {
  return (
    <div className="space-y-3 print:hidden">
      <form method="get" action={basePath} className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-6">
        <Field label="Año" htmlFor="rf-year">
          <select id="rf-year" name="year" defaultValue={String(filters.year)} className={inputClass}>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Periodo" htmlFor="rf-periodo">
          <select id="rf-periodo" name="periodo" defaultValue={filters.periodo} className={inputClass}>
            {periods.map((period) => (
              <option key={period} value={period}>
                {PERIOD_LABELS[period]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Mes" htmlFor="rf-mes">
          <select id="rf-mes" name="mes" defaultValue={filters.mes ? String(filters.mes) : ''} className={inputClass}>
            <option value="">—</option>
            {MONTH_NAMES.map((name, index) => (
              <option key={name} value={index + 1}>
                {name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Desde" htmlFor="rf-desde">
          <input id="rf-desde" type="date" name="desde" defaultValue={filters.desde ?? ''} className={inputClass} />
        </Field>
        <Field label="Hasta" htmlFor="rf-hasta">
          <input id="rf-hasta" type="date" name="hasta" defaultValue={filters.hasta ?? ''} className={inputClass} />
        </Field>
        <Field label="Facturas históricas" htmlFor="rf-historicas">
          <select id="rf-historicas" name="historicas" defaultValue={filters.includeLegacy ? '1' : '0'} className={inputClass}>
            <option value="1">Incluir</option>
            <option value="0">Excluir</option>
          </select>
        </Field>
        {showCompare ? (
          <Field label="Comparar con el año anterior" htmlFor="rf-comparar">
            <select id="rf-comparar" name="comparar" defaultValue={filters.compare ? '1' : '0'} className={inputClass}>
              <option value="0">No</option>
              <option value="1">Sí</option>
            </select>
          </Field>
        ) : null}
        <div className="flex items-end">
          <button type="submit" className="inline-flex w-full items-center justify-center rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
            Aplicar
          </button>
        </div>
      </form>
      {filters.error ? <p className="text-sm text-red-700 dark:text-red-300">{filters.error}</p> : null}
      {actions ? <div className="flex flex-wrap justify-end gap-2">{actions}</div> : null}
    </div>
  )
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-foreground">
        {label}
      </label>
      {children}
    </div>
  )
}

// Años para el selector: los últimos seis, incluido el año elegido.
export function yearOptions(current: number, todayYmd: string): number[] {
  const latest = Math.max(current, Number(todayYmd.slice(0, 4)))
  return Array.from({ length: 6 }, (_, index) => latest - index).reverse()
}
