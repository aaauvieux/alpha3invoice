// Activos de marca oficiales de public/brand/. La marca (hexágono) conserva su degradado original,
// por eso se muestra como imagen y no como SVG con currentColor.

type MarkProps = { height?: number; className?: string }

export function BrandMark({ height = 28, className }: MarkProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/brand/logo.svg" alt="" aria-hidden width={Math.round(height * 1.41)} height={height} className={className} />
  )
}

type WordmarkProps = { tone: 'navy' | 'white'; height?: number; className?: string }

// Logotipo "PROSOFT spain": navy para fondos claros, blanco para fondos oscuros (sidebar, navy).
export function BrandWordmark({ tone, height = 14, className }: WordmarkProps) {
  const src = tone === 'white' ? '/brand/logotipo-white.svg' : '/brand/logotipo.svg'
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="Prosoft Spain" width={Math.round(height * (1221.6 / 449.6))} height={height} className={className} />
  )
}
