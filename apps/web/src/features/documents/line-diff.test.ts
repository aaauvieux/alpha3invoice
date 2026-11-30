import { describe, expect, it } from 'vitest'
import { diffLines, finalPosition, tempPosition } from './line-diff'

describe('diffLines', () => {
  it('sin cambios: todas las líneas se actualizan, nada se borra ni se inserta', () => {
    expect(diffLines(['a', 'b'], [{ id: 'a' }, { id: 'b' }])).toEqual({
      remove: [],
      update: [
        { id: 'a', index: 0 },
        { id: 'b', index: 1 },
      ],
      insert: [],
    })
  })

  it('líneas nuevas (id null) se insertan con su índice', () => {
    expect(diffLines(['a'], [{ id: 'a' }, { id: null }])).toEqual({
      remove: [],
      update: [{ id: 'a', index: 0 }],
      insert: [{ index: 1 }],
    })
  })

  it('líneas quitadas en el editor se borran', () => {
    expect(diffLines(['a', 'b', 'c'], [{ id: 'c' }])).toEqual({
      remove: ['a', 'b'],
      update: [{ id: 'c', index: 0 }],
      insert: [],
    })
  })

  it('reordenar cambia el índice pero no la identidad', () => {
    expect(diffLines(['a', 'b'], [{ id: 'b' }, { id: 'a' }])).toEqual({
      remove: [],
      update: [
        { id: 'b', index: 0 },
        { id: 'a', index: 1 },
      ],
      insert: [],
    })
  })

  it('un id que no pertenece al documento se trata como línea nueva', () => {
    expect(diffLines(['a'], [{ id: 'zzz' }])).toEqual({
      remove: ['a'],
      update: [],
      insert: [{ index: 0 }],
    })
  })

  it('un id repetido sólo actualiza la primera aparición', () => {
    expect(diffLines(['a'], [{ id: 'a' }, { id: 'a' }])).toEqual({
      remove: [],
      update: [{ id: 'a', index: 0 }],
      insert: [{ index: 1 }],
    })
  })

  it('documento vacío: todo son inserciones', () => {
    expect(diffLines([], [{ id: null }, { id: null }])).toEqual({
      remove: [],
      update: [],
      insert: [{ index: 0 }, { index: 1 }],
    })
  })

  it('posiciones temporales no colisionan con las definitivas', () => {
    const finals = [0, 1, 2].map(finalPosition)
    const temps = [0, 1, 2].map(tempPosition)
    expect(finals).toEqual([1, 2, 3])
    expect(Math.min(...temps)).toBeGreaterThan(Math.max(...finals))
  })
})
