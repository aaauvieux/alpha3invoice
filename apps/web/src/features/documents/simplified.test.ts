import { describe, expect, it } from 'vitest'
import {
  customerLabel,
  exceedsLimit,
  FULL_INVOICE_HINT,
  formatEurosWhole,
  isSimplifiedLimit,
  issueBlockers,
  ivaIncluidoOf,
  limitMessage,
} from './simplified'

describe('límites F2', () => {
  it('solo acepta 400 y 3000 como límite', () => {
    expect(isSimplifiedLimit(400)).toBe(true)
    expect(isSimplifiedLimit(3000)).toBe(true)
    expect(isSimplifiedLimit(500)).toBe(false)
  })

  it('formatea euros sin decimales con separador de miles', () => {
    expect(formatEurosWhole(400)).toBe('400 €')
    expect(formatEurosWhole(3000)).toBe('3.000 €')
  })

  it('el mensaje coincide con el de la BD', () => {
    expect(limitMessage(400)).toBe('La factura simplificada no puede superar 400 € (IVA incluido). Emite una factura completa.')
    expect(limitMessage(3000)).toContain('3.000 €')
  })
})

describe('IVA incluido', () => {
  it('suma base, IVA y recargo, y excluye el IRPF', () => {
    // El IRPF no aparece como entrada: no puede entrar en el importe.
    expect(ivaIncluidoOf({ taxBase: 300, vatTotal: 63, surchargeTotal: 0 })).toBe(363)
    expect(ivaIncluidoOf({ taxBase: 300, vatTotal: 63, surchargeTotal: 15.6 })).toBe(378.6)
  })

  it('compara en céntimos: el límite exacto no excede', () => {
    expect(exceedsLimit(400, 400)).toBe(false)
    expect(exceedsLimit(400.01, 400)).toBe(true)
    expect(exceedsLimit(0.1 + 0.2 + 399.7, 400)).toBe(false)
  })

  it('una factura de 3000 € no excede el límite de actividades', () => {
    expect(exceedsLimit(2999.99, 3000)).toBe(false)
    expect(exceedsLimit(3000.01, 3000)).toBe(true)
  })
})

describe('issueBlockers', () => {
  it('F1 sin cliente no se puede emitir', () => {
    const blocks = issueBlockers({ invoiceType: 'F1', customerId: null, ivaIncluido: 100, limit: 400 })
    expect(blocks).toEqual([{ field: 'customer_id', message: 'Una factura completa (F1) necesita cliente.' }])
  })

  it('F1 con cliente no bloquea por importe aunque supere el límite', () => {
    expect(issueBlockers({ invoiceType: 'F1', customerId: 'c1', ivaIncluido: 9000, limit: 400 })).toEqual([])
  })

  it('F2 sin cliente es válida', () => {
    expect(issueBlockers({ invoiceType: 'F2', customerId: null, ivaIncluido: 120, limit: 400 })).toEqual([])
  })

  it('F2 por encima del límite se bloquea con el mensaje de la BD', () => {
    const blocks = issueBlockers({ invoiceType: 'F2', customerId: null, ivaIncluido: 450, limit: 400 })
    expect(blocks).toEqual([{ field: 'invoice_type', message: limitMessage(400) }])
  })

  it('con totales incompletos no bloquea por importe', () => {
    expect(issueBlockers({ invoiceType: 'F2', customerId: null, ivaIncluido: null, limit: 400 })).toEqual([])
  })
})

describe('textos de cliente', () => {
  it('sin cliente se muestra como cliente final', () => {
    expect(customerLabel(null)).toBe('Cliente final')
    expect(customerLabel('   ')).toBe('Cliente final')
    expect(customerLabel('Acme SL')).toBe('Acme SL')
  })

  it('la nota de deducción está en español', () => {
    expect(FULL_INVOICE_HINT).toBe('Si el cliente necesita deducirse el IVA, emite una factura completa.')
  })
})
