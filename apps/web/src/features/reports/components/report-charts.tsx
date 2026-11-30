'use client'

import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { formatCurrency } from '@/lib/format'

const compact = (value: number) => new Intl.NumberFormat('es-ES', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
const money = (value: unknown) => formatCurrency(Number(value))

export type SalesPoint = { label: string; total: number; previous?: number }

// Base o total por mes. Con comparación, el año anterior va como línea.
export function SalesChart({ data, compare }: { data: SalesPoint[]; compare: boolean }) {
  const config = {
    total: { label: 'Este periodo', color: '#0061ee' },
    previous: { label: 'Año anterior', color: '#64748b' },
  } satisfies ChartConfig
  return (
    <ChartContainer config={config} className="aspect-auto h-72 w-full">
      <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={12} interval={0} />
        <YAxis tickLine={false} axisLine={false} width={64} fontSize={12} tickFormatter={(v: number) => compact(v)} />
        <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<ChartTooltipContent hideIndicator formatter={money} />} />
        {compare ? <Legend verticalAlign="top" height={28} /> : null}
        <Bar dataKey="total" fill="#0061ee" radius={[6, 6, 0, 0]} maxBarSize={40} />
        {compare ? <Line dataKey="previous" stroke="#64748b" strokeWidth={2} dot={false} type="monotone" /> : null}
      </ComposedChart>
    </ChartContainer>
  )
}

export type CollectionPoint = { label: string; invoiced: number; collected: number }

// Facturado frente a cobrado por mes.
export function CollectionsChart({ data }: { data: CollectionPoint[] }) {
  const config = {
    invoiced: { label: 'Facturado', color: '#0061ee' },
    collected: { label: 'Cobrado', color: '#10b981' },
  } satisfies ChartConfig
  return (
    <ChartContainer config={config} className="aspect-auto h-72 w-full">
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={12} interval={0} />
        <YAxis tickLine={false} axisLine={false} width={64} fontSize={12} tickFormatter={(v: number) => compact(v)} />
        <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<ChartTooltipContent formatter={money} />} />
        <Legend verticalAlign="top" height={28} />
        <Bar dataKey="invoiced" fill="#0061ee" radius={[6, 6, 0, 0]} maxBarSize={28} />
        <Bar dataKey="collected" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ChartContainer>
  )
}

export type RankPoint = { name: string; total: number }

// Top clientes en barras horizontales.
export function RankingChart({ data }: { data: RankPoint[] }) {
  const config = { total: { label: 'Facturado', color: '#0061ee' } } satisfies ChartConfig
  return (
    <ChartContainer config={config} className="aspect-auto w-full" style={{ height: Math.max(160, data.length * 36) }}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid horizontal={false} strokeDasharray="3 3" />
        <XAxis type="number" tickLine={false} axisLine={false} fontSize={12} tickFormatter={(v: number) => compact(v)} />
        <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={150} fontSize={12} />
        <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<ChartTooltipContent hideIndicator formatter={money} />} />
        <Bar dataKey="total" fill="#0061ee" radius={[0, 6, 6, 0]} maxBarSize={24} />
      </BarChart>
    </ChartContainer>
  )
}
