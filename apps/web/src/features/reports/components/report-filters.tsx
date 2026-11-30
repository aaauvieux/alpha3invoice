import type { ReactNode } from 'react'
import { SelectField } from '@/components/ui/field'
import { DateField } from '@/components/ui/date-field'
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
        <SelectField
          id="rf-year"
          name="year"
          label="Año"
          defaultValue={String(filters.year)}
          options={years.map((year) => ({ value: String(year), label: String(year) }))}
        />
        <SelectField
          id="rf-periodo"
          name="periodo"
          label="Periodo"
          defaultValue={filters.periodo}
          options={periods.map((period) => ({ value: period, label: PERIOD_LABELS[period] }))}
        />
        <SelectField
          id="rf-mes"
          name="mes"
          label="Mes"
          defaultValue={filters.mes ? String(filters.mes) : ''}
          options={[{ value: '', label: '—' }, ...MONTH_NAMES.map((name, index) => ({ value: String(index + 1), label: name }))]}
        />
        <DateField id="rf-desde" name="desde" label="Desde" defaultValue={filters.desde ?? ''} />
        <DateField id="rf-hasta" name="hasta" label="Hasta" defaultValue={filters.hasta ?? ''} />
        <SelectField
          id="rf-historicas"
          name="historicas"
          label="Facturas históricas"
          defaultValue={filters.includeLegacy ? '1' : '0'}
          options={[
            { value: '1', label: 'Incluir' },
            { value: '0', label: 'Excluir' },
          ]}
        />
        {showCompare ? (
          <SelectField
            id="rf-comparar"
            name="comparar"
            label="Comparar con el año anterior"
            defaultValue={filters.compare ? '1' : '0'}
            options={[
              { value: '0', label: 'No' },
              { value: '1', label: 'Sí' },
            ]}
          />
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


// Años para el selector: los últimos seis, incluido el año elegido.
export function yearOptions(current: number, todayYmd: string): number[] {
  const latest = Math.max(current, Number(todayYmd.slice(0, 4)))
  return Array.from({ length: 6 }, (_, index) => latest - index).reverse()
}
