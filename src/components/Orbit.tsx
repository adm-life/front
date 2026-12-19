import { cn } from '@/lib/utils'

/** Anel de órbita girando devagar: usado no carregamento, login e celebrações. */
export function OrbitRing({
  size = 64,
  className,
  label = 'Carregando',
}: {
  size?: number
  className?: string
  label?: string
}) {
  return (
    <span
      className={cn('inline-flex items-center justify-center', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <circle cx="32" cy="32" r="9" fill="currentColor" opacity="0.18" />
        <g className="orbit-spin" style={{ transformOrigin: '32px 32px', transformBox: 'view-box' }}>
          <ellipse
            cx="32"
            cy="32"
            rx="26"
            ry="11"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            opacity="0.55"
            transform="rotate(-25 32 32)"
          />
          <circle cx="56" cy="20" r="3.2" fill="#e9c46a" />
        </g>
        <circle cx="32" cy="32" r="4.5" fill="currentColor" />
      </svg>
    </span>
  )
}

/**
 * Órbita de progresso de uma meta: o anel acompanha o percentual e o ponto
 * percorre a elipse. Ao concluir (100%), o anel fecha e o ponto chega ao centro.
 */
export function GoalOrbit({
  progress,
  completed,
  size = 44,
  className,
}: {
  progress: number
  completed?: boolean
  size?: number
  className?: string
}) {
  const clamped = Math.max(0, Math.min(100, progress))
  const radius = 24
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - clamped / 100)
  // Posição do ponto na órbita inclinada (-25°).
  const angle = (-90 + (clamped / 100) * 360) * (Math.PI / 180)
  const orbitRadiusX = 24
  const orbitRadiusY = 10
  const tilt = (-25 * Math.PI) / 180
  const px = Math.cos(angle) * orbitRadiusX
  const py = Math.sin(angle) * orbitRadiusY
  const dotX = 32 + px * Math.cos(tilt) - py * Math.sin(tilt)
  const dotY = 32 + px * Math.sin(tilt) + py * Math.cos(tilt)
  const dotFinal = completed || clamped >= 100 ? { x: 32, y: 32 } : { x: dotX, y: dotY }

  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center text-brand-600', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={completed ? 'Meta concluída' : `Progresso ${clamped.toFixed(0)}%`}
    >
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <circle cx="32" cy="32" r={radius} fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="3.5" />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 32 32)"
          className="transition-all duration-500 ease-out"
        />
        <ellipse
          cx="32"
          cy="32"
          rx={orbitRadiusX}
          ry={orbitRadiusY}
          fill="none"
          stroke="#e9c46a"
          strokeOpacity="0.7"
          strokeWidth="1.4"
          transform="rotate(-25 32 32)"
        />
        <circle
          cx={dotFinal.x}
          cy={dotFinal.y}
          r={completed ? 7 : 3.2}
          fill="#e9c46a"
          className="transition-all duration-500 ease-out"
        />
        <circle cx="32" cy="32" r={completed ? 4 : 2} fill="currentColor" opacity="0.85" />
      </svg>
    </span>
  )
}

/** Selo de micro-celebração para marcos (25%, 50%, 75%, 100%). */
export function milestoneReached(progress: number): 25 | 50 | 75 | 100 | null {
  if (progress >= 100) return 100
  if (progress >= 75) return 75
  if (progress >= 50) return 50
  if (progress >= 25) return 25
  return null
}
