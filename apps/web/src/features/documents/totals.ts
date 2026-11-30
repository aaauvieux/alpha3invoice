// Cálculo de totales de documentos. Espejo del cálculo de la base de datos.
//
// Aritmética entera para evitar errores de coma flotante:
//   cantidad  -> milésimas        (3 decimales)
//   precio    -> diezmilésimas    (4 decimales)
//   porcentaje-> centésimas       (2 decimales)
//   importes  -> céntimos
// El redondeo es "medio hacia fuera de cero", igual que round() de Postgres.

export type LineInput = {
  quantity: number
  unit_price: number
  discount_pct: number
  vat_rate: number
  surcharge_rate: number
}

export type BreakdownRow = {
  vat_rate: number
  surcharge_rate: number
  base: number
  vat: number
  surcharge: number
}

export type DocumentTotals = {
  lineBases: number[]
  breakdown: BreakdownRow[]
  taxBase: number
  vatTotal: number
  surchargeTotal: number
  irpfAmount: number
  total: number
}

// Divide redondeando a entero, medio hacia fuera de cero. n y d son BigInt y d > 0.
function roundDiv(n: bigint, d: bigint): bigint {
  if (n < BigInt(0)) return -roundDiv(-n, d)
  return (BigInt(2) * n + d) / (BigInt(2) * d)
}

// Convierte un número decimal a entero escalado (p. ej. 21.5 con escala 100 -> 2150).
// Math.round absorbe el error de coma flotante del tipo 1.005 * 100.
function scaled(value: number, scale: number): bigint {
  return BigInt(Math.round(value * scale))
}

function centsOf(value: bigint): number {
  return Number(value) / 100
}

// Base de una línea en céntimos: round2(cantidad × precio × (1 − descuento%)).
function lineBaseCents(line: LineInput): bigint {
  const qty = scaled(line.quantity, 1000) // milésimas
  const price = scaled(line.unit_price, 10000) // diezmilésimas
  const keep = BigInt(10000) - scaled(line.discount_pct, 100) // (1 − d/100) en diezmilésimas
  // valor = qty/1e3 * price/1e4 * keep/1e4  (en unidades) -> céntimos = valor * 100
  // céntimos = qty * price * keep / 1e9
  return roundDiv(qty * price * keep, BigInt(1000000000))
}

export function computeTotals(input: {
  lines: LineInput[]
  headerDiscountPct: number
  irpfRate: number
}): DocumentTotals {
  const lineBases = input.lines.map(lineBaseCents)
  const headerKeep = BigInt(10000) - scaled(input.headerDiscountPct, 100)

  // Agrupar por (IVA, recargo) como hace la base de datos.
  const groups = new Map<string, { vat: number; surcharge: number; base: bigint }>()
  input.lines.forEach((line, index) => {
    const key = `${line.vat_rate}|${line.surcharge_rate}`
    const group = groups.get(key) ?? {
      vat: line.vat_rate,
      surcharge: line.surcharge_rate,
      base: BigInt(0),
    }
    group.base += lineBases[index] ?? BigInt(0)
    groups.set(key, group)
  })

  const breakdown: BreakdownRow[] = []
  let taxBase = BigInt(0)
  let vatTotal = BigInt(0)
  let surchargeTotal = BigInt(0)

  for (const group of groups.values()) {
    // base del grupo = round2(Σ líneas × (1 − descuento cabecera%))
    const base = roundDiv(group.base * headerKeep, BigInt(10000))
    const vat = roundDiv(base * scaled(group.vat, 100), BigInt(10000))
    const surcharge = roundDiv(base * scaled(group.surcharge, 100), BigInt(10000))
    breakdown.push({
      vat_rate: group.vat,
      surcharge_rate: group.surcharge,
      base: centsOf(base),
      vat: centsOf(vat),
      surcharge: centsOf(surcharge),
    })
    taxBase += base
    vatTotal += vat
    surchargeTotal += surcharge
  }

  const irpf = roundDiv(taxBase * scaled(input.irpfRate, 100), BigInt(10000))
  const total = taxBase + vatTotal + surchargeTotal - irpf

  return {
    lineBases: lineBases.map(centsOf),
    breakdown,
    taxBase: centsOf(taxBase),
    vatTotal: centsOf(vatTotal),
    surchargeTotal: centsOf(surchargeTotal),
    irpfAmount: centsOf(irpf),
    total: centsOf(total),
  }
}

// Compara dos totales en céntimos (para detectar diferencias entre la vista previa y la BD).
export function sameTotals(a: { total: number; taxBase: number; vatTotal: number; irpfAmount: number }, b: { total: number; taxBase: number; vatTotal: number; irpfAmount: number }): boolean {
  const cents = (n: number) => Math.round(n * 100)
  return (
    cents(a.total) === cents(b.total) &&
    cents(a.taxBase) === cents(b.taxBase) &&
    cents(a.vatTotal) === cents(b.vatTotal) &&
    cents(a.irpfAmount) === cents(b.irpfAmount)
  )
}
