// @vitest-environment jsdom
import { useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { MoneyField } from './money-input'

afterEach(() => cleanup())

function Controlled({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial)
  return <MoneyField id="importe" label="Importe" value={value} onChange={setValue} />
}

describe('MoneyField', () => {
  it('mientras se escribe muestra el texto tal cual', async () => {
    render(<Controlled />)
    const input = screen.getByLabelText('Importe') as HTMLInputElement
    await userEvent.type(input, '1234,5')
    expect(input.value).toBe('1234,5')
  })

  it('al salir del campo formatea en es-ES con dos decimales mínimo', async () => {
    render(<Controlled />)
    const input = screen.getByLabelText('Importe') as HTMLInputElement
    await userEvent.type(input, '1234,5')
    fireEvent.blur(input)
    expect(input.value).toBe('1234,50')
  })

  it('agrupa miles a partir de cinco cifras', async () => {
    render(<Controlled initial="12500,5" />)
    const input = screen.getByLabelText('Importe') as HTMLInputElement
    fireEvent.blur(input)
    expect(input.value).toBe('12.500,50')
  })

  it('un valor no numérico se conserva para que el usuario lo corrija', async () => {
    render(<Controlled />)
    const input = screen.getByLabelText('Importe') as HTMLInputElement
    await userEvent.type(input, 'abc')
    fireEvent.blur(input)
    expect(input.value).toBe('abc')
  })

  it('muestra el error de validación y marca el campo como inválido', () => {
    render(<MoneyField id="importe" label="Importe" value="" onChange={() => undefined} errors={['Introduce un importe.']} />)
    const input = screen.getByLabelText('Importe')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Introduce un importe.')).toBeTruthy()
  })
})
