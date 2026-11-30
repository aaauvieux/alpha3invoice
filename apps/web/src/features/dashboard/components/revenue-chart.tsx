'use client'

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { formatCurrency } from '@/lib/format'
import type { MonthPoint } from '../queries'

const config = {
  total: { label: 'Facturado', color: '#0061ee' },
} satisfies ChartConfig

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

// "2026-03" -> "mar 26" (sin Date: el mes ya viene como texto del servidor).
function monthLabel(key: string): string {
  const [year, month] = key.split('-')
  return `${MONTHS[Number(month) - 1]} ${year.slice(2)}`
}

// Barras de facturación de los últimos 12 meses. Relleno con el degradado de marca.
export function RevenueChart({ series }: { series: MonthPoint[] }) {
  const data = series.map((point) => ({ month: monthLabel(point.month), total: point.total }))
  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full">
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="revenue-fill" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#3cc7e9" />
            <stop offset="50%" stopColor="#2199eb" />
            <stop offset="100%" stopColor="#0061ee" />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} fontSize={12} interval={0} />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={64}
          fontSize={12}
          tickFormatter={(value: number) => new Intl.NumberFormat('es-ES', { notation: 'compact', maximumFractionDigits: 1 }).format(value)}
        />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)' }}
          content={<ChartTooltipContent hideIndicator formatter={(value) => formatCurrency(Number(value))} />}
        />
        <Bar dataKey="total" fill="url(#revenue-fill)" radius={[6, 6, 0, 0]} maxBarSize={40} />
      </BarChart>
    </ChartContainer>
  )
}
