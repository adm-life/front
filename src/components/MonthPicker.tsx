import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonths, currentMonth, monthLabel } from '@/lib/format'
import { Button } from '@/components/ui'

export function MonthPicker({
  month,
  onChange,
  className,
}: {
  month: string
  onChange: (month: string) => void
  className?: string
}) {
  return (
    <div className={`flex items-center gap-1 rounded-lg border border-ink-300/70 bg-surface p-1 ${className ?? ''}`}>
      <Button variant="ghost" size="icon" onClick={() => onChange(addMonths(month, -1))} aria-label="Mês anterior">
        <ChevronLeft size={16} />
      </Button>
      <div className="relative">
        <input
          type="month"
          value={month}
          onChange={(event) => event.target.value && onChange(event.target.value)}
          className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
          aria-label="Selecionar mês"
        />
        <span className="pointer-events-none grid h-8 w-[168px] place-items-center rounded-md text-center text-sm font-medium text-ink-800 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500">
          {monthLabel(month)}
        </span>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onChange(addMonths(month, 1))}
        disabled={month >= currentMonth()}
        aria-label="Próximo mês"
      >
        <ChevronRight size={16} />
      </Button>
    </div>
  )
}
