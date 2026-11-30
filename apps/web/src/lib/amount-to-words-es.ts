// Importe en letra (español de España) para el recibo: "mil doscientos diez euros con cincuenta céntimos".
// Función pura. Trabaja con céntimos enteros para evitar errores de coma flotante.

const UNITS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve']
const TEENS = ['diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve']
const TWENTIES = ['veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve']
const TENS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa']
const HUNDREDS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos']

// 0 a 999 (forma masculina; el apócope "uno" -> "un" se aplica al final).
function below1000(n: number): string {
  if (n === 0) return ''
  if (n === 100) return 'cien'
  const parts: string[] = []
  const hundreds = Math.floor(n / 100)
  const rest = n % 100
  if (hundreds > 0) parts.push(HUNDREDS[hundreds] ?? '')
  if (rest > 0) {
    if (rest < 10) parts.push(UNITS[rest] ?? '')
    else if (rest < 20) parts.push(TEENS[rest - 10] ?? '')
    else if (rest < 30) parts.push(TWENTIES[rest - 20] ?? '')
    else {
      const tens = Math.floor(rest / 10)
      const units = rest % 10
      parts.push(units === 0 ? (TENS[tens] ?? '') : `${TENS[tens] ?? ''} y ${UNITS[units] ?? ''}`)
    }
  }
  return parts.join(' ')
}

// Cardinal de 0 a 999.999.999.999 en español. Millones: "un millón", "dos millones".
export function cardinalEs(n: number): string {
  if (n === 0) return 'cero'
  const parts: string[] = []
  const billions = Math.floor(n / 1_000_000_000)
  const millions = Math.floor((n % 1_000_000_000) / 1_000_000)
  const thousands = Math.floor((n % 1_000_000) / 1000)
  const rest = n % 1000

  if (billions > 0) parts.push(billions === 1 ? 'mil millones' : `${below1000(billions)} mil millones`)
  if (millions > 0) parts.push(millions === 1 ? 'un millón' : `${below1000(millions)} millones`)
  if (thousands > 0) parts.push(thousands === 1 ? 'mil' : `${below1000(thousands)} mil`)
  if (rest > 0) parts.push(below1000(rest))
  return parts.join(' ')
}

// Apócope: "uno" al final -> "un" (veintiuno -> veintiún, ciento uno -> ciento un).
function apocope(text: string): string {
  if (text.endsWith('veintiuno')) return text.replace(/veintiuno$/, 'veintiún')
  if (text.endsWith(' uno')) return text.replace(/ uno$/, ' un')
  if (text === 'uno') return 'un'
  return text
}

// Importe a letra: euros con céntimos. Ej.: 1210.5 -> "mil doscientos diez euros con cincuenta céntimos".
export function amountToWordsEs(amount: number): string {
  const cents = Math.round(amount * 100)
  if (cents < 0) throw new Error('amountToWordsEs: el importe no puede ser negativo')
  const euros = Math.floor(cents / 100)
  const centimes = cents % 100

  const euroWords = apocope(cardinalEs(euros))
  const euroNoun = euros === 1 ? 'euro' : 'euros'
  // "un millón de euros": con el millón exacto se añade "de".
  const deSuffix = euros >= 1_000_000 && euros % 1_000_000 === 0 ? ' de' : ''
  let text = `${euroWords}${deSuffix} ${euroNoun}`
  if (centimes > 0) {
    const centWords = apocope(cardinalEs(centimes))
    text += ` con ${centWords} ${centimes === 1 ? 'céntimo' : 'céntimos'}`
  }
  return text
}
