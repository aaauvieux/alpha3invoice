import { describe, expect, it } from 'vitest'
import { applyInput, applySaved, initialDirtyState, shouldConfirmLink } from './unsaved-guard'

const current = { href: 'https://app.test/clientes/1/editar', origin: 'https://app.test' }
const internal = { href: 'https://app.test/clientes/1', origin: 'https://app.test', target: '' }

describe('estado de la guardia', () => {
  it('empieza limpio y un cambio lo ensucia', () => {
    const clean = initialDirtyState()
    expect(clean.dirty).toBe(false)
    expect(applyInput(clean, false).dirty).toBe(true)
  })

  it('un cambio dentro de una zona ignorada (vista previa) no ensucia', () => {
    expect(applyInput(initialDirtyState(), true).dirty).toBe(false)
  })

  it('un guardado con error mantiene el cambio sin guardar', () => {
    const dirty = applyInput(initialDirtyState(), false)
    expect(applySaved(dirty, 'error').dirty).toBe(true)
  })

  it('un guardado con éxito o redirección lo da por guardado', () => {
    const dirty = applyInput(initialDirtyState(), false)
    expect(applySaved(dirty, 'success').dirty).toBe(false)
    expect(applySaved(dirty, 'redirect').dirty).toBe(false)
  })
})

describe('cuándo preguntar al seguir un enlace', () => {
  const dirty = { dirty: true }
  const clean = { dirty: false }

  it('pregunta por un enlace interno distinto con cambios sin guardar', () => {
    expect(shouldConfirmLink(dirty, internal, current)).toBe(true)
  })

  it('no pregunta sin cambios, en enlaces externos, en la misma página o en otra pestaña', () => {
    expect(shouldConfirmLink(clean, internal, current)).toBe(false)
    expect(shouldConfirmLink(dirty, { ...internal, origin: 'https://otra.test' }, current)).toBe(false)
    expect(shouldConfirmLink(dirty, { ...internal, href: current.href }, current)).toBe(false)
    expect(shouldConfirmLink(dirty, { ...internal, target: '_blank' }, current)).toBe(false)
  })
})
