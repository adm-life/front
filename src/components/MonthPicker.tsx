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
    <div className={`flex items-center gap-1 rounded-lg border border-ink-300/70 bg-white p-1 ${className ?? ''}`}>
      <Button variant="ghost" size="icon" onClick={() => onChange(addMonths(month, -1))} aria-label="Mês anterior">
        <ChevronLeft size={16} />
      </Button>
      <div className="relative">
        <input
          type="month"
          value={month}
          onChange={(event) => event.target.value && onChange(event.target.value)}
          className="h-8 w-[150px] cursor-pointer rounded-md bg-transparent px-1 text-center text-sm font-medium text-ink-800 focus:outline-none"
          aria-label="Selecionar mês"
        />
        <span className="sr-only">{monthLabel(month)}</span>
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
