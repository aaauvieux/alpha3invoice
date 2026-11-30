import { useId } from 'react'

// Motivo de circuito de la marca: trazos ortogonales y nodos. Se pinta con currentColor
// y se controla la intensidad con la opacidad (p. ej. text-white/[0.08]). Es decorativo.
export function CircuitPattern({ className }: { className?: string }) {
  // useId devuelve ":r0:"; se limpian los dos puntos para que el id sea válido en url(#...).
  const patternId = `circuit-${useId().replace(/:/g, '')}`
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={className}
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <pattern id={patternId} width="160" height="160" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1">
            <path d="M0 40H60L80 60H160" />
            <path d="M0 120H40V80H100L120 100V160" />
            <path d="M140 0V30L160 50" />
            <path d="M80 160V140H110" />
          </g>
          <g fill="currentColor">
            <circle cx="60" cy="40" r="2.5" />
            <circle cx="80" cy="60" r="1.5" />
            <circle cx="40" cy="120" r="2.5" />
            <circle cx="100" cy="80" r="2" />
            <circle cx="120" cy="100" r="1.5" />
            <circle cx="140" cy="30" r="2" />
            <circle cx="110" cy="140" r="2.5" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  )
}
