import { describe, expect, it } from 'vitest'
import { formatDateOnly, formatTimestamp, isValidDateOnly, monthRange, parseDateOnly, todayInMadrid } from './dates'

// Zonas con desfase negativo (el bug aparece) y positivo, y UTC.
const ZONES = ['America/Buenos_Aires', 'Asia/Tokyo', 'Europe/Madrid', 'UTC'] as const

const originalTz = process.env.TZ

// Node aplica process.env.TZ en caliente. Cada test fija la zona y la restaura al final.
function inZone(zone: string, fn: () => void) {
  process.env.TZ = zone
  try {
    fn()
  } finally {
    if (originalTz === undefined) delete process.env.TZ
    else process.env.TZ = originalTz
  }
}

describe('formatDateOnly: no depende de la zona horaria del proceso', () => {
  for (const zone of ZONES) {
    it(`2026-11-29 -> 29 de noviembre de 2026 con TZ=${zone}`, () => {
      inZone(zone, () => {
        expect(formatDateOnly('2026-11-29')).toBe('29 de noviembre de 2026')
      })
    })
  }

  it('formato corto dd/mm/yyyy también es estable en todas las zonas', () => {
    for (const zone of ZONES) {
      inZone(zone, () => {
        expect(formatDateOnly('2026-11-29', 'short')).toBe('29/11/2026')
      })
    }
  })

  it('primer y último día del año no se desplazan', () => {
    for (const zone of ZONES) {
      inZone(zone, () => {
        expect(formatDateOnly('2026-01-01')).toBe('01 de enero de 2026')
        expect(formatDateOnly('2026-12-31')).toBe('31 de diciembre de 2026')
      })
    }
  })
})

describe('reproducción del bug con el enfoque antiguo', () => {
  it('new Date("YYYY-MM-DD") cambia el día en Buenos Aires; el helper no', () => {
    inZone('America/Buenos_Aires', () => {
      // Medianoche UTC del 29 es el 28 a las 21:00 en Buenos Aires.
      expect(new Date('2026-11-29').getDate()).toBe(28)
      expect(formatDateOnly('2026-11-29')).toBe('29 de noviembre de 2026')
    })
  })
})

describe('parseDateOnly y validación', () => {
  it('descompone una fecha válida', () => {
    expect(parseDateOnly('2026-11-29')).toEqual({ y: 2026, m: 11, d: 29 })
  })

  it.each(['2026-02-30', '2026-13-01', '2026-00-10', '29/11/2026', '2026-11-29T00:00', ''])(
    'rechaza %j',
    (value) => {
      expect(parseDateOnly(value)).toBeNull()
      expect(isValidDateOnly(value)).toBe(false)
    }
  )

  it('acepta 29 de febrero en año bisiesto y lo rechaza en año común', () => {
    expect(isValidDateOnly('2028-02-29')).toBe(true)
    expect(isValidDateOnly('2026-02-29')).toBe(false)
  })

  it('formatDateOnly devuelve el valor original si no es una fecha válida', () => {
    expect(formatDateOnly('2026-02-30')).toBe('2026-02-30')
  })
})

describe('todayInMadrid', () => {
  it('usa el día de Madrid aunque la zona del proceso sea otra', () => {
    // 2026-11-29 23:30 UTC es ya 30 de noviembre en Madrid (UTC+1).
    const instant = new Date(Date.UTC(2026, 10, 29, 23, 30))
    inZone('America/Buenos_Aires', () => {
      expect(todayInMadrid(instant)).toBe('2026-11-30')
    })
    inZone('Asia/Tokyo', () => {
      expect(todayInMadrid(instant)).toBe('2026-11-30')
    })
  })

  it('devuelve formato YYYY-MM-DD', () => {
    expect(todayInMadrid(new Date(Date.UTC(2026, 0, 5, 12)))).toBe('2026-01-05')
  })
})

describe('monthRange', () => {
  it('devuelve el primer y último día de un mes de 31 días', () => {
    expect(monthRange('2026-11-15')).toEqual({ first: '2026-11-01', last: '2026-11-30' })
    expect(monthRange('2026-12-01')).toEqual({ first: '2026-12-01', last: '2026-12-31' })
  })

  it('respeta febrero bisiesto y común', () => {
    expect(monthRange('2028-02-10')?.last).toBe('2028-02-29')
    expect(monthRange('2026-02-10')?.last).toBe('2026-02-28')
  })

  it('devuelve null para una fecha inválida', () => {
    expect(monthRange('2026-02-30')).toBeNull()
  })
})

describe('formatTimestamp (Europe/Madrid)', () => {
  it('muestra el día de Madrid para un instante a medianoche UTC', () => {
    // 2026-11-29 23:30 UTC = 30 de noviembre en Madrid.
    const instant = new Date(Date.UTC(2026, 10, 29, 23, 30))
    inZone('America/Buenos_Aires', () => {
      expect(formatTimestamp(instant)).toBe('30 de noviembre de 2026')
    })
  })

  it('con withTime incluye la hora de Madrid', () => {
    const instant = new Date(Date.UTC(2026, 10, 29, 10, 5))
    expect(formatTimestamp(instant, { withTime: true })).toContain('11:05')
  })

  it('acepta cadenas ISO', () => {
    expect(formatTimestamp('2026-11-29T23:30:00Z')).toBe('30 de noviembre de 2026')
  })
})

