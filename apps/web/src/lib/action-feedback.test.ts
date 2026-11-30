// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast }))

import { notify, outcomeOf, runAction } from './action-feedback'

beforeEach(() => {
  toast.success.mockClear()
  toast.error.mockClear()
})

describe('outcomeOf', () => {
  it('sin estado no hay resultado', () => {
    expect(outcomeOf(null)).toBeNull()
    expect(outcomeOf(undefined)).toBeNull()
    expect(outcomeOf({})).toBeNull()
  })

  it('éxito con mensaje del servidor', () => {
    expect(outcomeOf({ success: 'Empresa guardada.' })).toEqual({ ok: true, message: 'Empresa guardada.' })
  })

  it('éxito booleano con mensaje aparte (registro)', () => {
    expect(outcomeOf({ success: true, message: 'Revisa tu correo.' })).toEqual({ ok: true, message: 'Revisa tu correo.' })
  })

  it('error general produce resultado de error', () => {
    expect(outcomeOf({ error: 'Sin conexión.' })).toEqual({ ok: false, error: 'Sin conexión.' })
  })

  it('un error con errores de campo no genera toast (se ve en el campo)', () => {
    expect(outcomeOf({ error: 'Ya existe un cliente con ese NIF', fieldErrors: { nif: ['Ya existe'] } })).toBeNull()
  })
})

describe('notify', () => {
  it('éxito: toast de éxito con el mensaje del servidor', () => {
    notify({ ok: true, message: 'Cliente creado.' })
    expect(toast.success).toHaveBeenCalledWith('Cliente creado.')
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('éxito sin mensaje: usa el de respaldo', () => {
    notify({ ok: true }, 'Hecho.')
    expect(toast.success).toHaveBeenCalledWith('Hecho.')
  })

  it('error: toast de error con el mensaje del servidor', () => {
    notify({ ok: false, error: 'No se pudo guardar.' })
    expect(toast.error).toHaveBeenCalledWith('No se pudo guardar.')
    expect(toast.success).not.toHaveBeenCalled()
  })
})

describe('runAction', () => {
  it('devuelve el resultado y avisa de éxito', async () => {
    const result = await runAction(async () => ({ ok: true as const, message: 'Factura emitida.' }))
    expect(result).toEqual({ ok: true, message: 'Factura emitida.' })
    expect(toast.success).toHaveBeenCalledWith('Factura emitida.')
  })

  it('devuelve el error y avisa del error', async () => {
    const result = await runAction(async () => ({ ok: false as const, error: 'El documento no existe.' }))
    expect(result).toEqual({ ok: false, error: 'El documento no existe.' })
    expect(toast.error).toHaveBeenCalledWith('El documento no existe.')
  })
})
