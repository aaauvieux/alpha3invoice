'use client'

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { formatCurrency } from '@/lib/format'

const config = {
  total: { label: 'Importe', color: '#0061ee' },
} satisfies ChartConfig

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

// "2026-03" -> "mar 26"
function monthLabel(key: string): string {
  const [year, month] = key.split('-')
  return `${MONTHS[Number(month) - 1]} ${year.slice(2)}`
}

const compact = (value: number) => new Intl.NumberFormat('es-ES', { notation: 'compact', maximumFractionDigits: 1 }).format(value)

// Barras horizontales: una por categoría o proveedor, ordenadas de mayor a menor.
export function HorizontalBars({ data, label }: { data: { name: string; total: number }[]; label: string }) {
  const height = Math.max(160, data.length * 36)
  return (
    <ChartContainer config={config} className="aspect-auto w-full" style={{ height }}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }} aria-label={label}>
        <CartesianGrid horizontal={false} strokeDasharray="3 3" />
        <XAxis type="number" tickLine={false} axisLine={false} fontSize={12} tickFormatter={compact} />
        <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={140} fontSize={12} />
        <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<ChartTooltipContent hideIndicator formatter={(value) => formatCurrency(Number(value))} />} />
        <Bar dataKey="total" name="total" fill="#2199eb" radius={[0, 6, 6, 0]} maxBarSize={24} />
      </BarChart>
    </ChartContainer>
  )
}

// Evolución mensual del periodo.
export function MonthlyBars({ data }: { data: { month: string; total: number }[] }) {
  const rows = data.map((point) => ({ month: monthLabel(point.month), total: point.total }))
  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full">
      <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} fontSize={12} interval={0} />
        <YAxis tickLine={false} axisLine={false} width={64} fontSize={12} tickFormatter={compact} />
        <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<ChartTooltipContent hideIndicator formatter={(value) => formatCurrency(Number(value))} />} />
        <Bar dataKey="total" name="total" fill="#2199eb" radius={[6, 6, 0, 0]} maxBarSize={40} />
      </BarChart>
    </ChartContainer>
  )
}
