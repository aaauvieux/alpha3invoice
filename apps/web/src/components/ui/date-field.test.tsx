// @vitest-environment jsdom
import { useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DateField } from './date-field'

afterEach(() => cleanup())

// Envoltorio controlado: refleja el valor como lo haría un formulario real.
function Controlled({ initial = '', onValue }: { initial?: string; onValue?: (ymd: string) => void }) {
  const [value, setValue] = useState(initial)
  return (
    <DateField
      id="fecha"
      name="fecha"
      label="Fecha"
      value={value}
      onChange={(ymd) => {
        setValue(ymd)
        onValue?.(ymd)
      }}
    />
  )
}

const hidden = (container: HTMLElement) => container.querySelector<HTMLInputElement>('input[type="hidden"][name="fecha"]')

describe('DateField', () => {
  it('escribir dd/mm/aaaa emite YYYY-MM-DD y lo envía en el campo oculto', async () => {
    const onValue = vi.fn()
    const { container } = render(<Controlled onValue={onValue} />)
    const input = screen.getByLabelText('Fecha')
    await userEvent.type(input, '09/03/2026')
    expect(onValue).toHaveBeenLastCalledWith('2026-03-09')
    expect(hidden(container)?.value).toBe('2026-03-09')
  })

  it('una fecha imposible muestra error y no cambia el valor', async () => {
    const onValue = vi.fn()
    render(<Controlled onValue={onValue} />)
    await userEvent.type(screen.getByLabelText('Fecha'), '31/02/2026')
    expect(screen.getByText(/Fecha no válida/)).toBeTruthy()
    expect(onValue).not.toHaveBeenCalledWith('2026-02-31')
    expect(onValue).not.toHaveBeenCalled()
  })

  it('al salir del campo se normaliza el texto válido a dd/mm/aaaa', async () => {
    render(<Controlled />)
    const input = screen.getByLabelText('Fecha') as HTMLInputElement
    await userEvent.type(input, '9/3/2026')
    fireEvent.blur(input)
    expect(input.value).toBe('09/03/2026')
  })

  it('borrar el texto deja la fecha vacía', async () => {
    const onValue = vi.fn()
    const { container } = render(<Controlled initial="2026-03-09" onValue={onValue} />)
    const input = screen.getByLabelText('Fecha') as HTMLInputElement
    expect(input.value).toBe('09/03/2026')
    await userEvent.clear(input)
    expect(onValue).toHaveBeenLastCalledWith('')
    expect(hidden(container)?.value).toBe('')
  })

  it('elegir un día en el calendario fija la fecha', async () => {
    const onValue = vi.fn()
    const { container } = render(<Controlled initial="2026-03-01" onValue={onValue} />)
    await userEvent.click(screen.getByRole('button', { name: /Abrir calendario: Fecha/ }))
    const day = (await screen.findAllByRole('button', { name: /9 de marzo de 2026/ }))[0]
    await userEvent.click(day)
    expect(onValue).toHaveBeenLastCalledWith('2026-03-09')
    expect(hidden(container)?.value).toBe('2026-03-09')
  })

  it('modo no controlado: usa defaultValue y sigue enviando el valor', async () => {
    const { container } = render(<DateField id="desde" name="desde" label="Desde" defaultValue="2026-01-15" />)
    expect((screen.getByLabelText('Desde') as HTMLInputElement).value).toBe('15/01/2026')
    expect(container.querySelector<HTMLInputElement>('input[name="desde"]')?.value).toBe('2026-01-15')
  })
})
