import { useState } from 'react'
import { Download, EyeOff, FileText, Target } from 'lucide-react'
import { toast } from 'sonner'
import type { BudgetProgress, BucketSummary, CategorySlice, MonthSummary } from '@/lib/finance'
import { exportMonthlySnapshotPdf } from '@/lib/export'
import { formatCurrencyRaw, monthLabel } from '@/lib/format'
import type { Goal } from '@/types'
import { Badge, Button, Modal, Progress } from '@/components/ui'

export function MonthlySnapshotModal({
  open,
  onClose,
  month,
  summary,
  byCategory,
  thermometer,
  budgets,
  goal,
  userName,
}: {
  open: boolean
  onClose: () => void
  month: string
  summary: MonthSummary
  byCategory: CategorySlice[]
  thermometer: { buckets: BucketSummary[]; income: number; totalExpense: number }
  budgets: BudgetProgress[]
  goal: Goal | null
  userName?: string
}) {
  const [hideValues, setHideValues] = useState(false)
  const money = (value: number) => (hideValues ? 'R$ ••••' : formatCurrencyRaw(value))
  const alerts = budgets.filter((budget) => budget.level !== 'ok')
  const suggestion = alerts.length > 0
    ? `${alerts[0]?.categoryName} está em ${(alerts[0]?.percent ?? 0).toFixed(0)}% do teto. Ajuste o próximo gasto para fechar o mês com folga.`
    : summary.balance > 0
      ? `Sobraram ${money(summary.balance)}. Que tal transformar parte dessa sobra em aporte na sua meta?`
      : byCategory[0]
        ? `Sua maior despesa foi ${byCategory[0].name} (${byCategory[0].share.toFixed(0)}% do total). Revise se dá para recuar sem perder qualidade de vida.`
        : 'Registre seus lançamentos para ver uma sugestão personalizada.'

  function handleDownload() {
    try {
      exportMonthlySnapshotPdf({
        month,
        summary,
        byCategory,
        thermometer,
        budgets,
        goal,
        hideValues,
        userName,
      })
      toast.success('Raio-x do mês gerado em PDF.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível gerar o PDF.')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Raio-x de ${monthLabel(month)}`}
      description="Um cartão-resumo do seu mês para guardar ou compartilhar."
      width="max-w-xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Fechar
          </Button>
          <Button onClick={handleDownload}>
            <Download size={15} /> Baixar PDF
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-2xl bg-brand-800 p-5 text-white">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-display text-lg font-semibold">
                Kalisto<span className="text-accent-300">.</span>
              </p>
              <p className="text-[11px] text-white/70">Finanças + qualidade de vida</p>
            </div>
            <Badge tone="accent">
              <FileText size={12} /> Raio-x do mês
            </Badge>
          </div>
          <p className="mt-4 font-display text-xl font-semibold">{monthLabel(month)}</p>
          {userName ? <p className="text-xs text-white/60">{userName}</p> : null}

          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              { label: 'Entrou', value: summary.income, tone: 'text-brand-200' },
              { label: 'Saiu', value: summary.expense, tone: 'text-red-200' },
              { label: 'Saldo', value: summary.balance, tone: summary.balance >= 0 ? 'text-accent-300' : 'text-red-200' },
            ].map((item) => (
              <div key={item.label} className="min-w-0 rounded-xl bg-white/10 p-3">
                <p className="text-[10px] uppercase tracking-wide text-white/65">{item.label}</p>
                <p className={`mt-1 truncate text-sm font-semibold tabular-nums sm:text-base ${item.tone}`}>
                  {money(item.value)}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-3">
            {thermometer.buckets.map((bucket) => {
              const over = bucket.percentOfIncome > bucket.target
              return (
                <div key={bucket.bucket}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/80">{bucket.label}</span>
                    <span className={over ? 'font-semibold text-red-200' : 'font-semibold text-accent-300'}>
                      {bucket.percentOfIncome.toFixed(0)}% · meta {bucket.target}%
                    </span>
                  </div>
                  <Progress
                    value={(bucket.percentOfIncome / bucket.target) * 100}
                    tone={over ? 'danger' : bucket.bucket === 'wants' ? 'accent' : 'brand'}
                    className="mt-1 bg-white/15"
                  />
                </div>
              )
            })}
          </div>

          <div className="mt-4 rounded-xl bg-white/10 p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-accent-300">
              <Target size={12} /> Meta em destaque
            </p>
            {goal ? (
              <>
                <div className="mt-1 flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-medium">{goal.title}</span>
                  <span className="shrink-0 text-xs text-white/70">
                    {money(goal.savedAmount)} de {money(goal.targetAmount)}
                  </span>
                </div>
                <Progress value={goalProgressSafe(goal)} tone="accent" className="mt-2 bg-white/15" />
              </>
            ) : (
              <p className="mt-1 text-xs text-white/70">Crie uma meta para acompanhar seu próximo objetivo.</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-ink-300/70 bg-canvas p-3 text-sm text-ink-700">
          <p className="text-xs font-semibold text-ink-800">Sugestão do mês</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-600">{suggestion}</p>
        </div>

        <label className="flex items-center gap-2 rounded-lg border border-ink-300/70 px-3 py-2 text-sm text-ink-700">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[#0e7c66]"
            checked={hideValues}
            onChange={(event) => setHideValues(event.target.checked)}
          />
          <EyeOff size={14} /> Esconder valores em reais (para publicar nas redes)
        </label>
      </div>
    </Modal>
  )
}

function goalProgressSafe(goal: Goal): number {
  if (goal.targetAmount <= 0) return 0
  return Math.min(100, (goal.savedAmount / goal.targetAmount) * 100)
}
