import { cn } from '@/lib/utils'

export function Logo({
  className,
  showWordmark = true,
  animated = false,
}: {
  className?: string
  showWordmark?: boolean
  animated?: boolean
}) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg
        viewBox="0 0 32 32"
        className="h-9 w-9 shrink-0"
        role="img"
        aria-label="Kalisto"
        focusable="false"
      >
        <defs>
          <linearGradient id="kalisto-mark" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0e7c66" />
            <stop offset="100%" stopColor="#0a5c4c" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="10" fill="url(#kalisto-mark)" />
        <g className={animated ? 'orbit-spin' : undefined}>
          <ellipse
            cx="16"
            cy="16"
            rx="11"
            ry="5.2"
            fill="none"
            stroke="#e9c46a"
            strokeWidth="1.3"
            transform="rotate(-25 16 16)"
            opacity="0.9"
          />
          <circle cx="26" cy="11.4" r="1.8" fill="#e9c46a" />
        </g>
        <circle cx="16" cy="16" r="5.4" fill="#ffffff" />
        <circle cx="17.8" cy="14.2" r="1.15" fill="#0e7c66" opacity="0.18" />
      </svg>
      {showWordmark ? (
        <span className="font-display text-lg font-semibold tracking-tight text-ink-900">
          Kalisto<span className="text-accent-500">.</span>
        </span>
      ) : null}
    </span>
  )
}
