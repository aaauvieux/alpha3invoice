import { Amount, DataTable } from '@/components/data-table'
import { formatDateOnly } from '@/lib/dates'
import { PAYMENT_METHODS } from '../../payments/status'
import type { SupplierPaymentRow } from '../queries'

function methodName(value: string): string {
  return PAYMENT_METHODS.find((m) => m.value === value)?.label ?? value
}

// Tabla de pagos a proveedores, compartida por el listado de /pagos y la pestaña Pagos de la ficha.
// En escritorio, tabla; en móvil, tarjetas (DataTable). La parte no repartida se muestra como "a cuenta".
export function PaymentsTable({ items, showSupplier }: { items: SupplierPaymentRow[]; showSupplier: boolean }) {
  const columns = [
    { key: 'date', header: 'Fecha' },
    ...(showSupplier ? [{ key: 'supplier', header: 'Proveedor' }] : []),
    { key: 'method', header: 'Medio', hideOnMobile: true },
    { key: 'applied', header: 'Aplicado', align: 'right' as const, hideOnMobile: true },
    { key: 'unapplied', header: 'A cuenta', align: 'right' as const, hideOnMobile: true },
    { key: 'amount', header: 'Importe', align: 'right' as const },
    { key: 'status', header: 'Estado' },
  ]
  return (
    <DataTable
      caption="Listado de pagos a proveedores"
      columns={columns}
      rows={items.map((payment) => {
        const date = formatDateOnly(payment.paymentDate, 'short')
        const cancelled = payment.status === 'cancelled'
        const unapplied = Math.max(0, Math.round((payment.amount - payment.applied) * 100) / 100)
        const status = cancelled ? <span className="text-sm text-muted-foreground">Anulado</span> : <span className="text-sm">Activo</span>
        return {
          id: payment.id,
          href: `/pagos/${payment.id}`,
          primary: payment.fullNumber ?? 'Sin número',
          cells: {
            date,
            ...(showSupplier ? { supplier: payment.supplierName ?? '—' } : {}),
            method: methodName(payment.method),
            applied: <Amount value={payment.applied} />,
            unapplied: cancelled ? '—' : <Amount value={unapplied} />,
            amount: <Amount value={payment.amount} />,
            status,
          },
          mobile: { subtitle: showSupplier ? (payment.supplierName ?? undefined) : methodName(payment.method), meta: date, amount: <Amount value={payment.amount} />, status },
        }
      })}
      empty={null}
    />
  )
}
