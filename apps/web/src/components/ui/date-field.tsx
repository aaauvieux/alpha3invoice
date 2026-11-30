'use client'

import { useState } from 'react'
import { es } from 'date-fns/locale'
import { CalendarDays } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { calendarDateToYmd, formatDateInput, parseDateInput, ymdToCalendarDate } from '@/lib/date-input'
import { cn } from '@/lib/utils'

export type DateFieldProps = {
  id: string
  name: string
  label: string
  // Modo controlado: valor 'YYYY-MM-DD' o vacío y callback al cambiar.
  value?: string
  onChange?: (ymd: string) => void
  // Modo no controlado (p. ej. filtros de servidor): valor inicial del formulario.
  defaultValue?: string
  errors?: string[]
  hint?: string
  required?: boolean
  disabled?: boolean
  className?: string
}

// Fecha con escritura libre (dd/mm/aaaa) y calendario en español, con la semana empezando en lunes.
// Todo es solo día: no hay conversión de zona horaria. El campo oculto "name" envía YYYY-MM-DD.
export function DateField({ id, name, label, value, onChange, defaultValue, errors, hint, required, disabled, className }: DateFieldProps) {
  const controlled = value !== undefined
  const [inner, setInner] = useState(defaultValue ?? '')
  const current = controlled ? value : inner

  const [text, setText] = useState(() => formatDateInput(current))
  const [invalid, setInvalid] = useState(false)
  const [open, setOpen] = useState(false)

  // Si el valor controlado cambia desde fuera (p. ej. al repetir un cobro) se refleja en el texto.
  const [lastValue, setLastValue] = useState(current)
  if (lastValue !== current) {
    setLastValue(current)
    setText(formatDateInput(current))
    setInvalid(false)
  }

  const error = errors?.[0] ?? (invalid ? 'Fecha no válida. Usa el formato dd/mm/aaaa.' : undefined)
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined

  function apply(ymd: string) {
    if (!controlled) setInner(ymd)
    onChange?.(ymd)
  }

  function commitText(next: string) {
    setText(next)
    const parsed = parseDateInput(next)
    if (parsed.ok) {
      setInvalid(false)
      apply(parsed.ymd)
    } else if (parsed.reason === 'empty') {
      setInvalid(false)
      apply('')
    } else {
      setInvalid(true)
    }
  }

  return (
    <div className={cn('flex flex-col gap-1.5', className)} data-invalid={error ? '' : undefined}>
      <Label htmlFor={id}>
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </Label>
      <div className="flex gap-2">
        <Input
          id={id}
          inputMode="numeric"
          placeholder="dd/mm/aaaa"
          autoComplete="off"
          value={text}
          disabled={disabled}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(event) => commitText(event.target.value)}
          onBlur={() => {
            // Al salir del campo, el texto válido se normaliza a dd/mm/aaaa.
            const parsed = parseDateInput(text)
            if (parsed.ok) setText(formatDateInput(parsed.ymd))
          }}
          className="font-mono tabular-nums"
        />
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="icon" disabled={disabled} aria-label={`Abrir calendario: ${label}`}>
              <CalendarDays aria-hidden />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-0">
            <Calendar
              mode="single"
              selected={ymdToCalendarDate(current)}
              defaultMonth={ymdToCalendarDate(current)}
              onSelect={(date) => {
                if (!date) return
                const ymd = calendarDateToYmd(date)
                setText(formatDateInput(ymd))
                setInvalid(false)
                apply(ymd)
                setOpen(false)
              }}
              weekStartsOn={1}
              locale={es}
            />
          </PopoverContent>
        </Popover>
      </div>
      <input type="hidden" name={name} value={current} />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
