import { describe, expect, it } from 'vitest'
import { csvCell, csvDate, csvFilename, csvNumber, toCsv } from './csv'

describe('csv', () => {
  it('importes con coma decimal y dos decimales', () => {
    expect(csvNumber(1234.5)).toBe('1234,50')
    expect(csvNumber(0)).toBe('0,00')
    expect(csvNumber(-20.1)).toBe('-20,10')
    expect(csvNumber(Number.NaN)).toBe('')
  })

  it('fechas yyyy-mm-dd pasan a dd/mm/yyyy', () => {
    expect(csvDate('2026-03-09')).toBe('09/03/2026')
    expect(csvDate(null)).toBe('')
    expect(csvDate('09/03/2026')).toBe('')
  })

  it('entrecomilla campos con separador, comillas o saltos y duplica las comillas', () => {
    expect(csvCell('Acme; SL')).toBe('"Acme; SL"')
    expect(csvCell('Dijo "hola"')).toBe('"Dijo ""hola"""')
    expect(csvCell('línea\nnueva')).toBe('"línea\nnueva"')
    expect(csvCell(' espacios ')).toBe('" espacios "')
  })

  it('neutraliza celdas que Excel leería como fórmula', () => {
    expect(csvCell('=SUMA(A1)')).toBe("'=SUMA(A1)")
    expect(csvCell('@cmd')).toBe("'@cmd")
    expect(csvCell('+34')).toBe("'+34")
  })

  it('vacío para null y undefined', () => {
    expect(csvCell(null)).toBe('')
    expect(csvCell(undefined)).toBe('')
  })

  it('documento completo: BOM, separador ; y CRLF', () => {
    const csv = toCsv(['Cliente', 'Total'], [['Acme', 10.5], ['Beta; SL', null]])
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv.slice(1)).toBe('Cliente;Total\r\nAcme;10,50\r\n"Beta; SL";\r\n')
  })

  it('nombre de fichero con fecha', () => {
    expect(csvFilename('Antigüedad de saldos', '2026-11-30')).toBe('Antig-edad-de-saldos-2026-11-30.csv')
  })
})
