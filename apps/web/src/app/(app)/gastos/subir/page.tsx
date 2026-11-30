import { Breadcrumbs } from '@/components/breadcrumbs'
import { PageHeader } from '@/components/page-header'
import { UploadQueue } from '@/features/expenses/components/upload-queue'

export const metadata = { title: 'Subir facturas · Alpha3Invoice' }

export default function SubirGastosPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ label: 'Compras' }, { label: 'Gastos', href: '/gastos' }, { label: 'Subir facturas' }]} />
        <PageHeader title="Subir facturas" description="La IA extrae los datos de cada factura. Revísalos antes de confirmar el gasto." />
      </div>
      <UploadQueue />
    </div>
  )
}
