import { describe, expect, it } from 'vitest'
import { DOC_KINDS, documentHref, KIND_PATH, type DocKind } from './kinds'

const ID = '0b6f1c2e-1111-4a2b-9c3d-000000000001'

// Una ruta de la app: una sola barra inicial, sin "//", sin barra final (salvo la raíz, que no usamos).
function assertWellFormed(href: string) {
  expect(href.startsWith('/')).toBe(true)
  expect(href.startsWith('//')).toBe(false)
  expect(href).not.toContain('//')
  expect(href.length).toBeGreaterThan(1)
  expect(href.endsWith('/')).toBe(false)
}

describe('documentHref: listado, nuevo, detalle y PDF por tipo', () => {
  it('factura: listado, nueva, detalle y PDF', () => {
    expect(documentHref('invoice')).toBe('/facturas')
    expect(documentHref('invoice', undefined, 'new')).toBe('/facturas/nueva')
    expect(documentHref('invoice', ID)).toBe(`/facturas/${ID}`)
    expect(documentHref('invoice', ID, 'pdf')).toBe(`/documentos/${ID}/pdf`)
  })

  it('rectificativa: comparte la sección de facturas', () => {
    expect(documentHref('credit_note')).toBe('/facturas')
    expect(documentHref('credit_note', ID)).toBe(`/facturas/${ID}`)
    expect(documentHref('credit_note', ID, 'pdf')).toBe(`/documentos/${ID}/pdf`)
  })

  it('presupuesto: listado, nuevo, detalle y PDF', () => {
    expect(documentHref('quote')).toBe('/presupuestos')
    expect(documentHref('quote', undefined, 'new')).toBe('/presupuestos/nuevo')
    expect(documentHref('quote', ID)).toBe(`/presupuestos/${ID}`)
    expect(documentHref('quote', ID, 'pdf')).toBe(`/documentos/${ID}/pdf`)
  })

  it('albarán: listado, nuevo, detalle y PDF', () => {
    expect(documentHref('delivery_note')).toBe('/albaranes')
    expect(documentHref('delivery_note', undefined, 'new')).toBe('/albaranes/nuevo')
    expect(documentHref('delivery_note', ID)).toBe(`/albaranes/${ID}`)
    expect(documentHref('delivery_note', ID, 'pdf')).toBe(`/documentos/${ID}/pdf`)
  })

  it('todas las combinaciones válidas son rutas bien formadas (sin "//", una barra inicial)', () => {
    for (const kind of DOC_KINDS) {
      assertWellFormed(documentHref(kind))
      assertWellFormed(documentHref(kind, undefined, 'new'))
      assertWellFormed(documentHref(kind, ID))
      assertWellFormed(documentHref(kind, ID, 'pdf'))
    }
  })

  it('normaliza identificadores con barras sobrantes', () => {
    expect(documentHref('quote', `/${ID}/`)).toBe(`/presupuestos/${ID}`)
    assertWellFormed(documentHref('delivery_note', `//${ID}//`))
  })

  it('el PDF exige identificador', () => {
    expect(() => documentHref('quote', undefined, 'pdf')).toThrow()
  })
})

describe('KIND_PATH: rutas de listado y de alta', () => {
  it('cada tipo tiene rutas bien formadas', () => {
    for (const kind of DOC_KINDS as readonly DocKind[]) {
      const path = KIND_PATH[kind]
      assertWellFormed(path.create)
      expect(path.list.split('?')[0]).not.toContain('//')
    }
  })

  it('el listado de rectificativas usa la vista de facturas con su filtro', () => {
    expect(KIND_PATH.credit_note.list).toBe('/facturas?vista=rectificativas')
  })
})
