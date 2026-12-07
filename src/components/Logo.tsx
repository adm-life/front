import { cn } from '@/lib/utils'

export function Logo({ className, showWordmark = true }: { className?: string; showWordmark?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-600">
        <span className="absolute h-[18px] w-[18px] rounded-full border border-accent-300/80" />
        <span className="h-2 w-2 rounded-full bg-white" />
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-accent-300" />
      </span>
      {showWordmark ? (
        <span className="font-display text-lg font-semibold tracking-tight">
          Orbe<span className="text-brand-600">Saldo</span>
        </span>
      ) : null}
    </span>
  )
}
