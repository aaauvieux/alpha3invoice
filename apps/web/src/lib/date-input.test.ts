import { describe, expect, it } from 'vitest'
import { calendarDateToYmd, formatDateInput, parseDateInput, ymdToCalendarDate } from './date-input'

describe('formato de fechas de formulario', () => {
  it('YYYY-MM-DD a dd/mm/aaaa, vacío si no es válida', () => {
    expect(formatDateInput('2026-03-09')).toBe('09/03/2026')
    expect(formatDateInput('2026-02-30')).toBe('')
    expect(formatDateInput(null)).toBe('')
    expect(formatDateInput('')).toBe('')
  })

  it('acepta dd/mm/aaaa, d/m/aaaa, otros separadores e ISO', () => {
    expect(parseDateInput('09/03/2026')).toEqual({ ok: true, ymd: '2026-03-09' })
    expect(parseDateInput('9/3/2026')).toEqual({ ok: true, ymd: '2026-03-09' })
    expect(parseDateInput('9.3.2026')).toEqual({ ok: true, ymd: '2026-03-09' })
    expect(parseDateInput('9-3-2026')).toEqual({ ok: true, ymd: '2026-03-09' })
    expect(parseDateInput('2026-03-09')).toEqual({ ok: true, ymd: '2026-03-09' })
    expect(parseDateInput('  09/03/2026 ')).toEqual({ ok: true, ymd: '2026-03-09' })
  })

  it('rechaza fechas imposibles, años de dos cifras y texto', () => {
    expect(parseDateInput('31/02/2026')).toEqual({ ok: false, reason: 'invalid' })
    expect(parseDateInput('29/02/2027')).toEqual({ ok: false, reason: 'invalid' })
    expect(parseDateInput('09/03/26')).toEqual({ ok: false, reason: 'invalid' })
    expect(parseDateInput('mañana')).toEqual({ ok: false, reason: 'invalid' })
    expect(parseDateInput('   ')).toEqual({ ok: false, reason: 'empty' })
  })

  it('29 de febrero válido en año bisiesto', () => {
    expect(parseDateInput('29/02/2028')).toEqual({ ok: true, ymd: '2028-02-29' })
  })

  it('ida y vuelta con el calendario sin desfase de zona', () => {
    for (const ymd of ['2026-01-01', '2026-03-29', '2026-12-31']) {
      const date = ymdToCalendarDate(ymd)
      expect(date).toBeDefined()
      expect(calendarDateToYmd(date!)).toBe(ymd)
    }
    expect(ymdToCalendarDate('no-es-fecha')).toBeUndefined()
  })
})
