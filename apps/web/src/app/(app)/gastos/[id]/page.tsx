import { Suspense } from 'react'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import * as z from 'zod'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { PageHeader } from '@/components/page-header'
import { Card } from '@/components/ui/card'
import { ExpenseForm } from '@/features/expenses/components/expense-form'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { PaymentBadge } from '@/features/payments/components/payment-badge'
import { paymentStatusBadge } from '@/features/payments/status'
import { expensePaymentStatuses } from '@/features/supplier-payments/queries'
import { ExpenseStatusBadge, ExpenseSourceTag } from '@/features/expenses/components/expense-status'
import { DeleteExpenseDialog, ReopenExpenseButton, RereadExpenseButton } from '@/features/expenses/components/expense-actions'
import { attachmentDownloadUrl, attachmentViewUrl, getExpense, getExpenseTaxLines, listExpenseCategories, listSupplierOptions } from '@/features/expenses/queries'
import { downloadFileName, mimeForAttachment } from '@/features/expenses/attachment'
import { aiMetaFromJson, extractionFromJson, formDefaultsFromExpense } from '@/features/expenses/form-defaults'
import { validateExtraction } from '@/features/expenses/ai'
import { formatCurrency } from '@/lib/format'
import { formatDateOnly } from '@/lib/dates'
import { getActiveTenant } from '@/lib/tenant'

export const metadata = { title: 'Gasto · Alpha3Invoice' }

type Params = Promise<{ id: string }>

export default function GastoPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={null}>
      <GastoFicha params={params} />
    </Suspense>
  )
}

async function GastoFicha({ params }: { params: Params }) {
  await connection()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()

  const active = await getActiveTenant()
  if (!active) redirect('/')
  const tenantId = active.tenant.id

  const expense = await getExpense(tenantId, id)
  if (!expense) notFound()

  const attachmentPath = expense.attachment_path
  const [lines, suppliers, categories, viewUrl, downloadUrl] = await Promise.all([
    getExpenseTaxLines(tenantId, expense.id),
    listSupplierOptions(tenantId),
    listExpenseCategories(tenantId),
    attachmentPath ? attachmentViewUrl(tenantId, attachmentPath) : null,
    attachmentPath ? attachmentDownloadUrl(tenantId, attachmentPath, downloadFileName(`factura-${expense.invoice_number ?? expense.id}`, attachmentPath)) : null,
  ])

  const readOnly = expense.status === 'confirmed'
  // Estado de cobro/pago de la factura (solo tiene sentido una vez confirmada).
  const payment = readOnly ? (await expensePaymentStatuses(tenantId, [expense.id])).get(expense.id) : undefined
  const mime = expense.attachment_path ? mimeForAttachment(expense.attachment_path) : null
  const extraction = extractionFromJson(expense.ai_extraction)
  const aiMeta = aiMetaFromJson(expense.ai_extraction)
  // Campos señalados por la lectura IA. Solo mientras el gasto está pendiente de revisar.
  const warnedFields = !readOnly && extraction ? validateExtraction(extraction).fields : undefined
  const warnings = readOnly ? [] : (expense.ai_warnings ?? [])
  const title = expense.supplier_name ?? 'Gasto sin proveedor'

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Breadcrumbs items={[{ label: 'Compras' }, { label: 'Gastos', href: '/gastos' }, { label: expense.invoice_number ?? 'Gasto' }]} />
        <PageHeader
          title={title}
          description={
            <span className="flex flex-wrap items-center gap-2">
              <ExpenseStatusBadge status={expense.status} />
              <ExpenseSourceTag source={expense.source} />
              {payment ? <PaymentBadge info={paymentStatusBadge(payment.paymentStatus)} /> : null}
              {expense.invoice_number ? <span>Factura {expense.invoice_number}</span> : null}
              {expense.issue_date ? <span>{formatDateOnly(expense.issue_date, 'short')}</span> : null}
              <span className="num">{formatCurrency(Number(expense.total))}</span>
            </span>
          }
          actions={
            readOnly ? (
              <>
                {payment && payment.balance > 0 && expense.supplier_id ? (
                  <Button asChild>
                    <Link href={`/pagos/nuevo?proveedor=${expense.supplier_id}&gasto=${expense.id}`}>Registrar pago</Link>
                  </Button>
                ) : null}
                <ReopenExpenseButton id={expense.id} />
              </>
            ) : (
              <>
                {expense.attachment_path ? <RereadExpenseButton id={expense.id} /> : null}
                <DeleteExpenseDialog id={expense.id} />
              </>
            )
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
        <section aria-label="Factura" className="lg:sticky lg:top-20">
          <DocumentPreview viewUrl={viewUrl} downloadUrl={downloadUrl} mime={mime} />
        </section>

        <section aria-label="Datos del gasto" className="min-w-0">
          {aiMeta?.fallback ? (
            <p className="mb-3 text-xs text-muted-foreground">Leído con {aiMeta.model} (modelo de respaldo)</p>
          ) : null}
          <ExpenseForm
            key={`${expense.id}-${expense.updated_at}`}
            mode="edit"
            id={expense.id}
            defaults={formDefaultsFromExpense(expense, lines)}
            suppliers={suppliers.map((s) => ({ id: s.id, label: `${s.legal_name}${s.nif ? ` · ${s.nif}` : ''}${s.active ? '' : ' (inactivo)'}` }))}
            categories={categories.filter((c) => c.active || c.id === expense.category_id).map((c) => ({ id: c.id, name: c.name }))}
            readOnly={readOnly}
            warnings={warnings}
            warnedFields={warnedFields}
            aiTotal={extraction?.total ?? null}
          />
        </section>
      </div>
    </div>
  )
}

// Original del gasto tal cual se subió (sin generar ningún PDF). El PDF va en iframe y la imagen en <img>.
// "Ver" abre en otra pestaña sin cabecera de descarga; "Descargar" usa el nombre con extensión.
function DocumentPreview({ viewUrl, downloadUrl, mime }: { viewUrl: string | null; downloadUrl: string | null; mime: string | null }) {
  if (!viewUrl) {
    return <Card className="p-6 text-sm text-muted-foreground">Este gasto no tiene factura adjunta. Puedes rellenar los datos a mano.</Card>
  }
  const toolbar = (
    <div className="flex flex-wrap items-center gap-4 border-t border-border p-3 text-sm">
      <a href={viewUrl} target="_blank" rel="noopener noreferrer" className="font-medium underline-offset-4 hover:underline">
        Ver en otra pestaña
      </a>
      {downloadUrl ? (
        <a href={downloadUrl} className="text-muted-foreground underline-offset-4 hover:underline">
          Descargar
        </a>
      ) : null}
    </div>
  )
  if (mime === 'application/pdf') {
    return (
      <Card className="overflow-hidden p-0">
        <iframe title="Factura adjunta" src={viewUrl} className="h-[75vh] w-full bg-muted" />
        {toolbar}
      </Card>
    )
  }
  return (
    <Card className="overflow-hidden p-0">
      <div className="p-2">
        {/* Enlace firmado de Storage: no pasa por el optimizador de imágenes de Next. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={viewUrl} alt="Factura adjunta" className="max-h-[75vh] w-full object-contain" />
      </div>
      {toolbar}
    </Card>
  )
}
