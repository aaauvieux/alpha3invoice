import Link from 'next/link'
import { ChartColumn, Clock, FileSpreadsheet, Wallet } from 'lucide-react'
import { Card } from '@/components/ui/card'

export const metadata = { title: 'Informes · Alpha3Invoice' }

type Report = {
  title: string
  description: string
  icon: typeof ChartColumn
  href?: string
}

const REPORTS: Report[] = [
  {
    title: 'Antigüedad de saldos',
    description: 'Qué te deben, por cliente y por tramo de días de retraso.',
    icon: Clock,
    href: '/informes/antiguedad',
  },
  { title: 'Facturación', description: 'Ventas por periodo, cliente y tipo de documento.', icon: ChartColumn, href: '/informes/facturacion' },
  { title: 'Cobros', description: 'Cobros registrados por medio de pago y periodo.', icon: Wallet, href: '/informes/cobros' },
  { title: 'IVA trimestral', description: 'Repercutido, retenciones y libro registro para la declaración.', icon: FileSpreadsheet, href: '/informes/iva' },
]

// Índice de informes. Los que aún no están disponibles se muestran desactivados.
export default function InformesPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Informes</h1>
        <p className="text-sm text-muted-foreground">Resúmenes para revisar tu facturación y tus cobros.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {REPORTS.map((report) => {
          const Icon = report.icon
          const body = (
            <Card className="h-full gap-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-brand-gradient text-white" aria-hidden>
                  <Icon className="size-4" />
                </span>
                {report.href ? null : (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">Próximamente</span>
                )}
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-foreground">{report.title}</h2>
                <p className="text-sm text-muted-foreground">{report.description}</p>
              </div>
            </Card>
          )
          return report.href ? (
            <Link key={report.title} href={report.href} className="rounded-xl transition hover:-translate-y-px focus-visible:outline-2">
              {body}
            </Link>
          ) : (
            <div key={report.title} aria-disabled="true" className="opacity-70">
              {body}
            </div>
          )
        })}
      </div>
    </div>
  )
}
