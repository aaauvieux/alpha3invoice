'use client'

import { useEffect, useRef, useState, type DragEvent } from 'react'
import Link from 'next/link'
import { Camera, CheckCircle2, CircleAlert, FileText, Loader2, RotateCw, Upload } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { startExpenseUpload } from '../actions'
import { requestExpenseReading } from '../read-client'
import { EXPENSE_MAX_FILE_BYTES, validateExpenseUpload } from '../file-validation'

type Stage = 'waiting' | 'uploading' | 'reading' | 'done' | 'error'

type Item = {
  key: string
  name: string
  size: number
  stage: Stage
  // Fase que ha fallado: 'upload' (reintenta la subida) o 'read' (reintenta solo la lectura).
  failedAt?: 'upload' | 'read'
  error?: string
  expenseId?: string
  warnings?: number
  // Fichero válido que se puede reintentar (los rechazados por tipo o tamaño no).
  retryable?: boolean
}

const STAGE_TEXT: Record<Stage, string> = {
  waiting: 'En cola',
  uploading: 'Subiendo…',
  reading: 'Leyendo con IA…',
  done: 'Listo: revisa los datos',
  error: 'Error',
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

// Subida de facturas: varios ficheros a la vez, procesados uno tras otro para no saturar la lectura IA.
export function UploadQueue() {
  const [items, setItems] = useState<Item[]>([])
  const [dragging, setDragging] = useState(false)
  const files = useRef(new Map<string, File>())
  // Borrador ya creado por cada fichero: permite reintentar solo la lectura.
  const progress = useRef(new Map<string, { expenseId: string }>())
  const queue = useRef<string[]>([])
  const running = useRef(false)
  const counter = useRef(0)
  const fileInput = useRef<HTMLInputElement>(null)
  const cameraInput = useRef<HTMLInputElement>(null)

  const patch = (key: string, change: Partial<Item>) => setItems((current) => current.map((item) => (item.key === key ? { ...item, ...change } : item)))

  // Procesa la cola de principio a fin. Solo corre un bucle a la vez.
  async function drain() {
    if (running.current) return
    running.current = true
    try {
      while (queue.current.length > 0) {
        const key = queue.current.shift() as string
        await processItem(key)
      }
    } finally {
      running.current = false
    }
  }

  // Fase de subida y lectura de un fichero. Si ya hay borrador creado (fallo solo en la lectura), no se sube otra vez.
  async function processItem(key: string) {
    const file = files.current.get(key)
    if (!file) return
    const known = progress.current.get(key)

    let expenseId = known?.expenseId
    if (!expenseId) {
      patch(key, { stage: 'uploading', error: undefined, failedAt: undefined })
      const formData = new FormData()
      formData.set('file', file)
      const started = await startExpenseUpload(formData)
      if (!started.ok) {
        patch(key, { stage: 'error', failedAt: 'upload', error: started.error })
        return
      }
      expenseId = started.id
      progress.current.set(key, { expenseId })
      patch(key, { expenseId })
    }

    patch(key, { stage: 'reading', error: undefined, failedAt: undefined })
    const read = await requestExpenseReading(expenseId)
    if (!read.ok) {
      patch(key, { stage: 'error', failedAt: 'read', error: read.error })
      return
    }
    patch(key, { stage: 'done', warnings: read.warnings.length })
  }

  function enqueue(list: FileList | File[]) {
    const accepted: Item[] = []
    for (const file of Array.from(list)) {
      const key = `f${++counter.current}`
      const check = validateExpenseUpload({ name: file.name, type: file.type, size: file.size })
      if (!check.ok) {
        accepted.push({ key, name: file.name, size: file.size, stage: 'error', failedAt: 'upload', error: check.error })
        continue
      }
      files.current.set(key, file)
      queue.current.push(key)
      accepted.push({ key, name: file.name, size: file.size, stage: 'waiting', retryable: true })
    }
    setItems((current) => [...current, ...accepted])
    void drain()
  }

  function retry(item: Item) {
    if (!files.current.has(item.key)) return
    queue.current.push(item.key)
    patch(item.key, { stage: 'waiting', error: undefined })
    void drain()
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    if (event.dataTransfer.files.length > 0) enqueue(event.dataTransfer.files)
  }

  const finished = items.length > 0 && items.every((item) => item.stage === 'done' || item.stage === 'error')
  const pendingReview = items.filter((item) => item.stage === 'done').length

  return (
    <div className="space-y-6">
      <div
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'flex flex-col items-center gap-4 rounded-xl border-2 border-dashed border-border bg-card px-6 py-10 text-center transition-colors',
          dragging && 'border-brand bg-brand/5'
        )}
      >
        <Upload className="size-8 text-muted-foreground" aria-hidden />
        <div className="space-y-1">
          <p className="font-medium text-foreground">Arrastra aquí tus facturas</p>
          <p className="text-sm text-muted-foreground">PDF, JPG, PNG o WEBP, de hasta {EXPENSE_MAX_FILE_BYTES / (1024 * 1024)} MB cada una.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" onClick={() => fileInput.current?.click()}>
            <FileText data-icon="inline-start" aria-hidden />
            Elegir ficheros
          </Button>
          <Button type="button" variant="outline" onClick={() => cameraInput.current?.click()}>
            <Camera data-icon="inline-start" aria-hidden />
            Hacer foto
          </Button>
        </div>
        <input
          ref={fileInput}
          type="file"
          multiple
          accept="application/pdf,image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label="Elegir facturas"
          tabIndex={-1}
          onChange={(event) => {
            if (event.target.files) enqueue(event.target.files)
            event.target.value = ''
          }}
        />
        <input
          ref={cameraInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className="sr-only"
          aria-label="Hacer foto de una factura"
          tabIndex={-1}
          onChange={(event) => {
            if (event.target.files) enqueue(event.target.files)
            event.target.value = ''
          }}
        />
      </div>

      {items.length > 0 ? (
        <ul className="space-y-3" aria-label="Ficheros subidos">
          {items.map((item) => (
            <li key={item.key}>
              <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <p className="truncate font-medium text-foreground">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{formatSize(item.size)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                  <StageBadge item={item} />
                  {item.stage === 'done' && item.expenseId ? (
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/gastos/${item.expenseId}`}>Revisar</Link>
                    </Button>
                  ) : null}
                  {item.stage === 'error' && item.retryable ? (
                    <Button size="sm" variant="outline" onClick={() => retry(item)}>
                      <RotateCw data-icon="inline-start" aria-hidden />
                      {item.failedAt === 'read' ? 'Reintentar lectura' : 'Reintentar'}
                    </Button>
                  ) : null}
                </div>
                {item.stage === 'error' && item.error ? (
                  <p className="w-full text-sm text-destructive sm:order-last">{item.error}</p>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      ) : null}

      {finished ? (
        <Alert tone={pendingReview > 0 ? 'success' : 'info'}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              {pendingReview > 0
                ? `${pendingReview} ${pendingReview === 1 ? 'factura lista' : 'facturas listas'} para revisar.`
                : 'No se ha procesado ninguna factura.'}
            </span>
            <Button asChild size="sm">
              <Link href="/gastos?tab=pendientes">Ir a pendientes de revisar</Link>
            </Button>
          </div>
        </Alert>
      ) : null}
    </div>
  )
}

function StageBadge({ item }: { item: Item }) {
  if (item.stage === 'done') {
    const text = item.warnings && item.warnings > 0 ? `Listo: ${item.warnings} ${item.warnings === 1 ? 'aviso' : 'avisos'}` : STAGE_TEXT.done
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="size-4" aria-hidden />
        {text}
      </span>
    )
  }
  if (item.stage === 'error') {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-destructive">
        <CircleAlert className="size-4" aria-hidden />
        {STAGE_TEXT.error}
      </span>
    )
  }
  const busy = item.stage === 'uploading' || item.stage === 'reading'
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground" aria-live="polite">
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {item.stage === 'reading' ? <ElapsedReading /> : STAGE_TEXT[item.stage]}
    </span>
  )
}

// "Leyendo con IA… 12 s": cuenta desde que empieza la lectura. Se monta al entrar en esa fase.
function ElapsedReading() {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => clearInterval(timer)
  }, [])
  return <span>{`Leyendo con IA… ${seconds} s`}</span>
}
