import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  FileText,
  ListChecks,
  Lock,
  Plus,
  Repeat,
  Scale,
  Sparkles,
  Target,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '@/lib/api'
import {
  addMonths,
  currentMonth,
  daysUntil,
  formatCurrency,
  formatDate,
  monthLabel,
  monthShortLabel,
} from '@/lib/format'
import {
  averageSpendByCategory,
  budgetProgress,
  bucketSummary,
  expensesByCategory,
  monthlySeries,
  nextMonthCommitment,
  summarize,
  weekKey,
} from '@/lib/finance'
import { detectSubscriptions, subscriptionsTotal } from '@/lib/subscriptions'
import { exportReportPdf, exportTransactionsToXlsx } from '@/lib/export'
import { canExportData, EXPORT_UPGRADE_HINT } from '@/lib/catalog'
import { useAuth } from '@/stores/auth'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import { Badge, Button, Card, EmptyState, PageHeader, Progress, Select, Skeleton, StatCard } from '@/components/ui'
import { MonthPicker } from '@/components/MonthPicker'
import { OnboardingModal } from '@/components/OnboardingModal'
import { MonthlySnapshotModal } from '@/components/MonthlySnapshotModal'
import { OrbitRing } from '@/components/Orbit'

function readClosedMonths(): Record<string, string> {
  try {
    const raw = localStorage.getItem('kalisto.monthClosed')
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function endLabel(content: string, color: string, lastIndex: number) {
  return (props: unknown) => {
    const point = props as { index?: number; x?: number | string; y?: number | string }
    if (point.index !== lastIndex) return null
    return (
      <text x={Number(point.x) + 6} y={Number(point.y) + 4} fill={color} fontSize={11} fontWeight={600}>
        {content}
      </text>
    )
  }
}

export function Dashboard() {
  const queryClient = useQueryClient()
  const [month, setMonth] = useState(currentMonth())
  const user = useAuth((state) => state.user)
  const { data: planAccess } = usePlanAccess()
  const canExport = planAccess
    ? planAccess.resources.exportData === true
    : canExportData(user?.plan)
  const canBudgets = planAccess ? planAccess.resources.budgets === true : false
  const canGoals = planAccess ? planAccess.resources.goals === true : false
  const resourceReady = Boolean(planAccess)

  const [onboardingOpen, setOnboardingOpen] = useState(false)
  const [snapshotOpen, setSnapshotOpen] = useState(false)
  const [monthCloseGoalId, setMonthCloseGoalId] = useState('')
  const [closedMonths, setClosedMonths] = useState<Record<string, string>>(readClosedMonths)
  const [checklistHidden, setChecklistHidden] = useState(() => {
    try {
      return localStorage.getItem('kalisto.checklist.hidden') === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    if (user && user.onboardingCompleted === false) setOnboardingOpen(true)
  }, [user?.id, user?.onboardingCompleted])

  const { data: transactions = [], isLoading, isFetched } = useQuery({
    queryKey: ['transactions', month],
    queryFn: () => api.transactions.list({ month }),
  })

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: api.categories.list,
  })

  // Free não tem orçamentos: não dispara a chamada (a API responderia 403).
  const { data: budgets = [] } = useQuery({
    queryKey: ['budgets', month],
    queryFn: () => api.budgets.list(month),
    enabled: canBudgets,
  })

  const { data: goals = [] } = useQuery({
    queryKey: ['goals'],
    queryFn: api.goals.list,
    enabled: canGoals,
  })

  const { data: streak } = useQuery({
    queryKey: ['users', 'streak'],
    queryFn: api.users.streak,
  })

  const range = useMemo(() => {
    const start = `${addMonths(month, -5)}-01`
    // Inclui o mês seguinte para mostrar o que já está comprometido.
    const end = `${addMonths(month, 2)}-01`
    return { start, end }
  }, [month])

  const { data: rangeTransactions = [] } = useQuery({
    queryKey: ['transactions-range', range.start, range.end],
    queryFn: () => api.transactions.list({ startDate: range.start, endDate: range.end }),
  })

  // Parcelas futuras podem ir além dos próximos meses; buscamos à parte só para
  // saber até quando vão, sem contaminar o radar de assinaturas.
  const futureRange = useMemo(
    () => ({ start: `${addMonths(month, 2)}-01`, end: `${addMonths(month, 61)}-01` }),
    [month],
  )
  const { data: futureTransactions = [] } = useQuery({
    queryKey: ['transactions-range', futureRange.start, futureRange.end],
    queryFn: () => api.transactions.list({ startDate: futureRange.start, endDate: futureRange.end }),
  })

  const prevMonth = addMonths(month, -1)
  const nextMonth = addMonths(month, 1)
  const monthCloseKey = `${user?.id ?? 'anon'}:${prevMonth}`
  const monthAlreadyClosed = Boolean(closedMonths[monthCloseKey])

  const summary = useMemo(() => summarize(transactions), [transactions])
  const byCategory = useMemo(() => expensesByCategory(transactions, categories), [transactions, categories])
  const thermometer = useMemo(() => bucketSummary(transactions, categories), [transactions, categories])
  const budgetRows = useMemo(() => budgetProgress(budgets, transactions), [budgets, transactions])
  const alerts = budgetRows.filter((budget) => budget.level !== 'ok')
  const pending = [...transactions]
    .filter((transaction) => transaction.status === 'pending')
    .sort((a, b) => a.date.localeCompare(b.date))

  const rangePoints = useMemo(() => monthlySeries(rangeTransactions), [rangeTransactions])
  const series = useMemo(() => {
    const months: string[] = []
    for (let index = 5; index >= 0; index -= 1) months.push(addMonths(month, -index))
    return months.map((key) => {
      const found = rangePoints.find((point) => point.month === key)
      return {
        month: monthShortLabel(key),
        Receitas: found?.income ?? 0,
        Despesas: found?.expense ?? 0,
      }
    })
  }, [rangePoints, month])

  const previousSurplus = Math.max(0, rangePoints.find((point) => point.month === prevMonth)?.balance ?? 0)
  const commitment = useMemo(
    () => nextMonthCommitment([...rangeTransactions, ...futureTransactions], nextMonth),
    [rangeTransactions, futureTransactions, nextMonth],
  )
  const nextMonthAverages = useMemo(
    () =>
      averageSpendByCategory(rangeTransactions, [addMonths(month, -3), addMonths(month, -2), addMonths(month, -1)])
        .filter((item) => item.average > 0)
        .slice(0, 3),
    [rangeTransactions, month],
  )
  const activeGoals = goals.filter((goal) => goal.status === 'active')

  useEffect(() => {
    if (activeGoals.length === 0) {
      setMonthCloseGoalId('')
      return
    }
    if (!activeGoals.some((goal) => goal.id === monthCloseGoalId)) {
      setMonthCloseGoalId(activeGoals[0]?.id ?? '')
    }
  }, [activeGoals, monthCloseGoalId])

  const recent = [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7)
  const subscriptions = useMemo(() => detectSubscriptions(rangeTransactions), [rangeTransactions])
  const subscriptionTotals = useMemo(() => subscriptionsTotal(subscriptions), [subscriptions])
  const isDemoActive =
    transactions.some((item) => item.isDemo) || budgets.some((item) => item.isDemo) || goals.some((item) => item.isDemo)
  const isEmpty = isFetched && transactions.length === 0 && rangeTransactions.length === 0

  // "Sua semana": resumo curto com a semana atual e o alerta de orçamento mais apertado.
  const weekly = useMemo(() => {
    if (month !== currentMonth()) return null
    const monday = weekKey(new Date())
    const startDate = new Date(`${monday}T00:00:00.000Z`)
    const endDate = new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000)
    const startISO = startDate.toISOString().slice(0, 10)
    const endISO = endDate.toISOString().slice(0, 10)
    let income = 0
    let expense = 0
    for (const transaction of transactions) {
      if (transaction.status !== 'paid') continue
      const day = transaction.date.slice(0, 10)
      if (day < startISO || day >= endISO) continue
      if (transaction.type === 'income') income += transaction.amount
      else expense += transaction.amount
    }
    const topAlert = budgetRows.find((budget) => budget.level !== 'ok') ?? null
    const now = new Date()
    const lastDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate()
    const daysLeft = Math.max(0, lastDay - now.getUTCDate())
    return { income, expense, topAlert, daysLeft }
  }, [month, transactions, budgetRows])

  const checklistItems = useMemo(() => {
    const items: Array<{ key: string; label: string; done: boolean; to: string }> = [
      {
        key: 'import',
        label: 'Importe seu extrato',
        done: rangeTransactions.some((item) => item.description === 'Importado do extrato'),
        to: '/lancamentos?importar=1',
      },
    ]
    if (canBudgets) {
      items.push({ key: 'budget', label: 'Crie um orçamento', done: budgets.length > 0, to: '/orcamentos' })
    }
    if (canGoals) {
      items.push({ key: 'goal', label: 'Defina uma meta', done: goals.length > 0, to: '/metas' })
    }
    return items
  }, [rangeTransactions, budgets, goals, canBudgets, canGoals])
  const checklistDone = checklistItems.every((item) => item.done)
  const showChecklist = resourceReady && !checklistHidden && checklistItems.length > 0 && !checklistDone

  const diagnosis = user?.diagnosis
  const diagnosisTips = [
    diagnosis?.cardDebt
      ? { title: 'Organize os gastos com tetos', text: 'Defina um limite por categoria e receba alerta aos 80%.', to: '/orcamentos' }
      : null,
    diagnosis?.savingGoal
      ? { title: 'Dê um destino ao que sobra', text: 'Crie uma meta e veja quanto guardar por mês.', to: '/metas' }
      : null,
    diagnosis?.financing
      ? { title: 'Simule antes de assinar', text: 'Compare PRICE x SAC e veja se cabe no seu mês.', to: '/simuladores' }
      : null,
  ].filter((tip): tip is { title: string; text: string; to: string } => tip !== null)

  const demoMutation = useMutation({
    mutationFn: api.users.addDemo,
    onSuccess: (result) => {
      toast.success(`Dados de exemplo carregados: ${result.transactions} lançamentos.`)
      invalidateAll()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const clearDemoMutation = useMutation({
    mutationFn: api.users.clearDemo,
    onSuccess: () => {
      toast.success('Dados de exemplo removidos.')
      invalidateAll()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const monthCloseMutation = useMutation({
    mutationFn: async () => {
      if (!monthCloseGoalId) throw new Error('Escolha uma meta.')
      if (previousSurplus <= 0) throw new Error('Não há sobra para guardar.')
      return api.goals.addContribution(monthCloseGoalId, {
        amount: previousSurplus,
        note: `Sobra de ${monthLabel(prevMonth)}`,
      })
    },
    onSuccess: (result) => {
      const goalTitle = goals.find((goal) => goal.id === monthCloseGoalId)?.title ?? 'meta'
      toast.success(`Aporte de ${formatCurrency(previousSurplus)} registrado em “${goalTitle}”.`)
      if (result.goal.status === 'completed') toast.success('Meta concluída! 🎉')
      setClosedMonths((current) => {
        const next = { ...current, [monthCloseKey]: new Date().toISOString() }
        try {
          localStorage.setItem('kalisto.monthClosed', JSON.stringify(next))
        } catch {
          // Sem localStorage: fica fechado só nesta sessão.
        }
        return next
      })
      void queryClient.invalidateQueries({ queryKey: ['goals'] })
      void queryClient.invalidateQueries({ queryKey: ['transactions-range'] })
      void queryClient.invalidateQueries({ queryKey: ['users', 'streak'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  function invalidateAll() {
    void queryClient.invalidateQueries({ queryKey: ['transactions'] })
    void queryClient.invalidateQueries({ queryKey: ['transactions-range'] })
    void queryClient.invalidateQueries({ queryKey: ['budgets'] })
    void queryClient.invalidateQueries({ queryKey: ['goals'] })
    void queryClient.invalidateQueries({ queryKey: ['projects'] })
    void queryClient.invalidateQueries({ queryKey: ['users', 'streak'] })
  }

  function dismissChecklist() {
    setChecklistHidden(true)
    try {
      localStorage.setItem('kalisto.checklist.hidden', '1')
    } catch {
      // ignore
    }
  }

  function handleExportXlsx() {
    exportTransactionsToXlsx(transactions, month, user?.plan, canExport)
  }

  function handleExportPdf() {
    exportReportPdf(
      { month, summary, transactions, byCategory, budgets: budgetRows },
      user?.plan,
      canExport,
    )
  }

  const goalForSnapshot = activeGoals[0] ?? goals[0] ?? null
  const nextMonthLabel = lastInstallmentLabel(commitment.lastInstallmentMonth)
  const heroPositive = summary.balance >= 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Painel"
        description="Sua visão do mês: o que entrou, o que saiu e para onde o dinheiro está indo."
        actions={
          <>
            <MonthPicker month={month} onChange={setMonth} />
            <Button
              variant="secondary"
              size="md"
              onClick={() => setSnapshotOpen(true)}
              disabled={transactions.length === 0}
              title="Gere um cartão-resumo do mês em PDF"
            >
              <Sparkles size={15} /> Raio-x do mês
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={handleExportXlsx}
              disabled={!canExport || transactions.length === 0}
              title={canExport ? undefined : EXPORT_UPGRADE_HINT}
            >
              <Download size={15} /> Excel
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={handleExportPdf}
              disabled={!canExport || transactions.length === 0}
              title={canExport ? undefined : EXPORT_UPGRADE_HINT}
            >
              <FileText size={15} /> PDF
            </Button>
            <Link to="/lancamentos?novo=1">
              <Button size="md">
                <Plus size={15} /> Lançamento
              </Button>
            </Link>
          </>
        }
      />

      {isDemoActive ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent-200 bg-accent-50 px-3 py-2 text-sm text-accent-800">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles size={15} /> Você está vendo dados de exemplo (fictícios) para testar sem medo.
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => clearDemoMutation.mutate()}
            disabled={clearDemoMutation.isPending}
          >
            {clearDemoMutation.isPending ? 'Limpando…' : 'Limpar dados de exemplo'}
          </Button>
        </div>
      ) : null}

      {showChecklist || diagnosisTips.length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {showChecklist ? (
            <Card className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ListChecks size={17} className="text-brand-600" />
                  <h2 className="text-sm font-semibold">Seus primeiros passos</h2>
                </div>
                <button
                  type="button"
                  onClick={dismissChecklist}
                  aria-label="Ocultar checklist"
                  className="rounded p-1 text-ink-400 hover:bg-canvas hover:text-ink-700"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {checklistItems.map((item) => (
                  <Link
                    key={item.key}
                    to={item.to}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                      item.done
                        ? 'border-emerald-200 bg-emerald-50/60 text-emerald-800'
                        : 'border-ink-300/70 text-ink-700 hover:border-brand-400 hover:bg-brand-50/40'
                    }`}
                  >
                    {item.done ? (
                      <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                    ) : (
                      <span className="h-4 w-4 shrink-0 rounded-full border-2 border-ink-300" />
                    )}
                    <span className={`flex-1 ${item.done ? 'line-through opacity-80' : 'font-medium'}`}>
                      {item.label}
                    </span>
                    {item.done ? <span className="text-[11px]">Feito</span> : <ChevronRight size={14} />}
                  </Link>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-ink-500">
                {checklistDone
                  ? ''
                  : `${checklistItems.filter((item) => item.done).length} de ${checklistItems.length} concluído(s) — cada passo deixa o painel mais seu.`}
              </p>
            </Card>
          ) : null}

          {diagnosisTips.length > 0 ? (
            <Card className="p-4">
              <div className="flex items-center gap-2">
                <Sparkles size={17} className="text-brand-600" />
                <h2 className="text-sm font-semibold">Comece por aqui</h2>
              </div>
              <p className="mt-1 text-xs text-ink-500">Sugestões a partir das suas respostas no início.</p>
              <div className="mt-3 grid gap-2">
                {diagnosisTips.map((tip) => (
                  <Link
                    key={tip.to}
                    to={tip.to}
                    className="flex items-center gap-3 rounded-lg border border-ink-300/70 px-3 py-2 transition-colors hover:border-brand-400 hover:bg-brand-50/40"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink-800">{tip.title}</span>
                      <span className="block text-xs text-ink-500">{tip.text}</span>
                    </span>
                    <ChevronRight size={15} className="shrink-0 text-ink-400" />
                  </Link>
                ))}
              </div>
            </Card>
          ) : null}
        </div>
      ) : null}

      {alerts.length > 0 || pending.length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {alerts.length > 0 ? (
            <Card className="border-amber-200 bg-amber-50/40 p-5">
              <div className="flex items-center gap-2">
                <AlertTriangle size={17} className="text-amber-600" />
                <h2 className="text-base font-semibold">Alertas de orçamento</h2>
                <Badge tone="warning" className="ml-auto">
                  <AlertTriangle size={11} /> {alerts.length} em atenção
                </Badge>
              </div>
              <div className="mt-3 space-y-3">
                {alerts.slice(0, 4).map((budget) => {
                  const remaining = Math.max(0, budget.limitAmount - budget.spent)
                  const over = budget.percent >= 100
                  return (
                    <div key={budget.id}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="truncate font-medium text-ink-800">{budget.categoryName}</span>
                        <Badge tone={over ? 'danger' : 'warning'}>
                          {over ? <AlertTriangle size={11} /> : <Clock size={11} />}
                          {over ? 'Teto estourado' : `${budget.percent.toFixed(0)}%`}
                        </Badge>
                      </div>
                      <Progress
                        value={budget.percent}
                        tone={over ? 'danger' : 'warning'}
                        className="mt-1.5 h-2"
                        markers
                      />
                      <p className="mt-1 text-xs text-ink-600">
                        {over
                          ? `Você passou ${formatCurrency(budget.spent - budget.limitAmount)} do teto de ${budget.categoryName}.`
                          : `Você já usou ${budget.percent.toFixed(0)}% de ${budget.categoryName}. Ainda restam ${formatCurrency(remaining)}.`}
                      </p>
                    </div>
                  )
                })}
                <Link to="/orcamentos" className="inline-block text-xs font-medium text-brand-700 underline">
                  Ver todos os orçamentos
                </Link>
              </div>
            </Card>
          ) : null}

          {pending.length > 0 ? (
            <Card className="p-5">
              <div className="flex items-center gap-2">
                <CalendarClock size={17} className="text-ink-500" />
                <h2 className="text-base font-semibold">Contas pendentes</h2>
                <Badge tone="warning" className="ml-auto">
                  {formatCurrency(summary.pendingExpense)}
                </Badge>
              </div>
              <div className="mt-3 space-y-2">
                {pending.slice(0, 5).map((transaction) => {
                  const days = daysUntil(transaction.date)
                  return (
                    <div key={transaction.id} className="flex items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink-800">{transaction.title}</p>
                        <p className="flex items-center gap-1.5 text-[11px] text-ink-500">
                          <Clock size={11} /> {formatDate(transaction.date)}
                          {days === 0 ? <Badge tone="danger">Vence hoje</Badge> : null}
                          {days === 1 ? <Badge tone="warning">Vence amanhã</Badge> : null}
                          {days !== null && days < 0 ? <Badge tone="danger">Em atraso</Badge> : null}
                        </p>
                      </div>
                      <span
                        className={
                          transaction.type === 'expense'
                            ? 'shrink-0 tabular-nums text-red-600'
                            : 'shrink-0 tabular-nums text-brand-700'
                        }
                      >
                        {formatCurrency(transaction.amount)}
                      </span>
                    </div>
                  )
                })}
                <Link to="/lancamentos" className="mt-2 inline-block text-xs font-medium text-brand-700 underline">
                  Ver todos os lançamentos
                </Link>
              </div>
            </Card>
          ) : null}
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
      ) : (
        <>
          <Card
            className={`p-5 ${
              heroPositive ? 'border-brand-300/70 bg-brand-50/30' : 'border-red-200 bg-red-50/40'
            }`}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm text-ink-600">Neste mês você está</p>
                <h2 className={`mt-1 font-display text-2xl font-semibold sm:text-3xl ${heroPositive ? 'text-brand-800' : 'text-red-700'}`}>
                  {summary.balance === 0
                    ? 'empatado: nem sobra, nem dívida'
                    : heroPositive
                      ? 'no azul — sobrou para metas e projetos'
                      : 'no vermelho — os gastos passaram as receitas'}
                </h2>
                <p className={`mt-2 text-3xl font-semibold tabular-nums sm:text-4xl ${heroPositive ? 'text-brand-700' : 'text-red-600'}`}>
                  {summary.balance > 0 ? '+' : summary.balance < 0 ? '−' : ''}
                  {formatCurrency(Math.abs(summary.balance))}
                </p>
                <p className="mt-1 text-xs text-ink-500">
                  {formatCurrency(summary.income)} de receitas pagas − {formatCurrency(summary.expense)} de despesas pagas
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-[11px] uppercase tracking-wide text-ink-500">{monthLabel(month)}</p>
                {user?.name ? <p className="text-xs text-ink-500">{user.name.split(' ')[0]}, aqui está o seu mês.</p> : null}
              </div>
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Receitas pagas"
              value={formatCurrency(summary.income)}
              tone="success"
              icon={<ArrowUpCircle size={16} />}
              hint={`${summary.paidCount} lançamento(s) quitado(s)`}
            />
            <StatCard
              label="Despesas pagas"
              value={formatCurrency(summary.expense)}
              tone="danger"
              icon={<ArrowDownCircle size={16} />}
              hint={summary.pendingExpense > 0 ? `${formatCurrency(summary.pendingExpense)} ainda pendente` : 'Tudo pago até agora'}
            />
            <StatCard
              label="Pendências"
              value={String(summary.pendingCount)}
              tone="warning"
              icon={<CalendarClock size={16} />}
              hint={`${formatCurrency(summary.pendingExpense)} em contas a pagar`}
            />
          </div>
        </>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {weekly ? (
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarClock size={17} className="text-brand-600" />
                <h2 className="text-base font-semibold">Sua semana</h2>
              </div>
              <Badge tone="brand">Resumo semanal</Badge>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-canvas p-3">
                <p className="text-[11px] uppercase tracking-wide text-ink-500">Entrou</p>
                <p className="text-lg font-semibold tabular-nums text-brand-700">{formatCurrency(weekly.income)}</p>
              </div>
              <div className="rounded-lg bg-canvas p-3">
                <p className="text-[11px] uppercase tracking-wide text-ink-500">Saiu</p>
                <p className="text-lg font-semibold tabular-nums text-red-600">{formatCurrency(weekly.expense)}</p>
              </div>
            </div>
            <p className="mt-3 text-sm text-ink-600">
              {weekly.topAlert ? (
                <>
                  <strong className="text-ink-800">{weekly.topAlert.categoryName}</strong> está em{' '}
                  <strong className={weekly.topAlert.percent >= 100 ? 'text-red-600' : 'text-amber-700'}>
                    {weekly.topAlert.percent.toFixed(0)}% do teto
                  </strong>
                  {weekly.topAlert.percent < 100
                    ? `; ainda restam ${formatCurrency(Math.max(0, weekly.topAlert.limitAmount - weekly.topAlert.spent))}.`
                    : '.'}
                </>
              ) : (
                'Nenhum teto em risco nesta semana.'
              )}{' '}
              {weekly.daysLeft === 0 ? 'Hoje é o último dia do mês.' : `Faltam ${weekly.daysLeft} dia(s) para o fim do mês.`}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ink-300/50 pt-3">
              {streak && !streak.paused ? (
                <div className="flex items-center gap-2 text-xs text-ink-600">
                  <OrbitRing size={26} className="text-brand-600" label="Semanas em órbita" />
                  <span>
                    <strong className="text-ink-800">{streak.current} semana(s) em órbita</strong> · melhor: {streak.best}
                    {streak.isPrivate ? (
                      <span className="ml-1 inline-flex items-center gap-0.5 text-ink-400">
                        <Lock size={10} /> privado
                      </span>
                    ) : null}
                  </span>
                </div>
              ) : streak?.paused ? (
                <span className="text-xs text-ink-500">Sequência pausada nas configurações.</span>
              ) : (
                <span className="text-xs text-ink-500">Registre algo nesta semana para iniciar sua órbita.</span>
              )}
              <Link to="/configuracoes?tab=rituals" className="text-xs font-medium text-brand-700 underline">
                {user?.weeklyEmailEnabled ? 'Resumo por e-mail ativo' : 'Ativar lembrete semanal'}
              </Link>
            </div>
          </Card>
        ) : null}

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Target size={17} className="text-brand-600" />
            <h2 className="text-base font-semibold">Mês que vem já está comprometido</h2>
          </div>
          <p className="text-xs text-ink-500">{monthLabel(nextMonth)}</p>
          {commitment.total > 0 || commitment.installmentCount > 0 ? (
            <>
              <p className="mt-3 text-2xl font-semibold tabular-nums text-ink-900">
                {formatCurrency(commitment.total)}
              </p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <Badge tone="neutral">{formatCurrency(commitment.fixed)} de fixos</Badge>
                {commitment.installmentCount > 0 ? (
                  <Badge tone="info">
                    {commitment.installmentGroups} parcelamento(s) · {commitment.installmentCount} parcela(s)
                  </Badge>
                ) : null}
                {nextMonthLabel ? <Badge tone="accent">parcelas até {nextMonthLabel}</Badge> : null}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink-500">
                Fixos e parcelas já lançados para {monthLabel(nextMonth)}. Parcelas futuras entram automaticamente quando
                você marca “É parcelado?” ao criar um lançamento.
              </p>
            </>
          ) : (
            <div className="mt-3 rounded-lg bg-canvas p-3 text-sm text-ink-500">
              Nada comprometido em {monthLabel(nextMonth)} ainda. Lance um gasto fixo ou parcelado para ver o compromisso
              futuro aqui.
              <div className="mt-2">
                <Link to="/lancamentos?novo=1" className="text-xs font-medium text-brand-700 underline">
                  Lançar agora
                </Link>
              </div>
            </div>
          )}
          {nextMonthAverages.length > 0 ? (
            <p className="mt-3 border-t border-ink-300/50 pt-3 text-[11px] leading-relaxed text-ink-500">
              Pela sua média dos últimos 3 meses, o mês novo deve pedir:{' '}
              {nextMonthAverages.map((item, index) => (
                <span key={item.categoryId}>
                  {index > 0 ? ' · ' : ''}
                  <strong className="text-ink-700">{item.name}</strong> ~{formatCurrency(item.average)}
                </span>
              ))}
              .
            </p>
          ) : null}
        </Card>

        {canGoals && activeGoals.length > 0 && previousSurplus > 0 && !monthAlreadyClosed ? (
          <Card className="p-5 lg:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <Sparkles size={17} className="text-brand-600" /> Fechamento de {monthLabel(prevMonth)}
                </h2>
                <p className="mt-1 text-sm text-ink-600">
                  Sobrou <strong className="text-brand-700">{formatCurrency(previousSurplus)}</strong> no mês passado.
                  Transforme essa sobra em aporte com um clique.
                </p>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                <Select
                  value={monthCloseGoalId}
                  onChange={(event) => setMonthCloseGoalId(event.target.value)}
                  aria-label="Escolher meta"
                  className="sm:w-56"
                >
                  {activeGoals.map((goal) => (
                    <option key={goal.id} value={goal.id}>
                      {goal.title}
                    </option>
                  ))}
                </Select>
                <Button
                  onClick={() => monthCloseMutation.mutate()}
                  disabled={monthCloseMutation.isPending || !monthCloseGoalId}
                >
                  {monthCloseMutation.isPending ? 'Guardando…' : `Guardar ${formatCurrency(previousSurplus)}`}
                </Button>
              </div>
            </div>
          </Card>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Gastos por categoria</h2>
              <p className="text-xs text-ink-500">{monthLabel(month)} · apenas despesas pagas</p>
            </div>
            <Badge tone="brand">
              {byCategory.length} {byCategory.length === 1 ? 'categoria' : 'categorias'}
            </Badge>
          </div>

          {byCategory.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                icon={<Sparkles size={22} />}
                title={isEmpty ? 'Seu mês está em branco' : 'Nenhuma despesa paga neste mês'}
                description="Lance um gasto de hoje, importe seu extrato ou veja com dados de exemplo."
                action={
                  <>
                    <Link to="/lancamentos?novo=1">
                      <Button size="sm">
                        <Plus size={14} /> Lançar gasto de hoje
                      </Button>
                    </Link>
                    <Link to="/lancamentos?importar=1">
                      <Button size="sm" variant="secondary">
                        Importar extrato
                      </Button>
                    </Link>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => demoMutation.mutate()}
                      disabled={demoMutation.isPending}
                    >
                      <Sparkles size={14} /> {demoMutation.isPending ? 'Carregando…' : 'Ver com dados de exemplo'}
                    </Button>
                  </>
                }
              />
            </div>
          ) : (
            <div className="mt-4 grid gap-2 md:grid-cols-2">
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={byCategory}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={62}
                      outerRadius={95}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {byCategory.map((item) => (
                        <Cell key={item.categoryId} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="scrollbar-thin max-h-[260px] space-y-1.5 overflow-y-auto pr-1">
                {byCategory.map((item) => (
                  <div key={item.categoryId} className="flex items-center gap-2 text-sm">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="min-w-0 flex-1 truncate text-ink-600">{item.name}</span>
                    <span className="tabular-nums text-ink-800">{formatCurrency(item.value)}</span>
                    <span className="w-10 text-right text-xs tabular-nums text-ink-400">
                      {item.share.toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Scale size={17} className="text-brand-600" />
            <h2 className="text-base font-semibold">Termômetro 50-30-20</h2>
          </div>
          <p className="mt-1 text-xs text-ink-500">
            {thermometer.income > 0
              ? `Sobre a renda de ${formatCurrency(thermometer.income)} neste mês.`
              : 'Sem receitas pagas: percentuais calculados sobre as despesas.'}
          </p>

          <div className="mt-5 space-y-4">
            {thermometer.buckets.map((bucket) => {
              const over = bucket.percentOfIncome > bucket.target
              return (
                <div key={bucket.bucket}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-ink-700">{bucket.label}</span>
                    <span className="text-xs text-ink-500">
                      meta {bucket.target}% ·{' '}
                      <span className={over ? 'font-semibold text-red-600' : 'font-semibold text-brand-700'}>
                        {bucket.percentOfIncome.toFixed(0)}%
                      </span>
                    </span>
                  </div>
                  <Progress
                    value={(bucket.percentOfIncome / bucket.target) * 100}
                    tone={over ? 'danger' : bucket.bucket === 'wants' ? 'accent' : 'brand'}
                    className="mt-1.5 h-2"
                  />
                  <p className="mt-1 text-[11px] text-ink-400">{formatCurrency(bucket.amount)} no grupo</p>
                </div>
              )
            })}
          </div>

          <div className="mt-5 rounded-lg bg-canvas p-3 text-[11px] leading-relaxed text-ink-500">
            Classificação automática pelas categorias. Ajuste o grupo em{' '}
            <Link to="/configuracoes" className="font-medium text-brand-700 underline">
              Categorias
            </Link>
            .
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Evolução dos últimos 6 meses</h2>
              <p className="text-xs text-ink-500">Receitas e despesas pagas</p>
            </div>
          </div>
          <div className="mt-4 h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 8, right: 72, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  tickFormatter={(value) => new Intl.NumberFormat('pt-BR', { notation: 'compact' }).format(Number(value))}
                  width={48}
                />
                <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                <Line type="monotone" dataKey="Receitas" stroke="#0e7c66" strokeWidth={2.5} dot={{ r: 3 }} animationDuration={280}>
                  <LabelList
                    dataKey="Receitas"
                    content={endLabel('Receitas', '#0e7c66', series.length - 1) as never}
                  />
                </Line>
                <Line type="monotone" dataKey="Despesas" stroke="#c99a2e" strokeWidth={2.5} dot={{ r: 3 }} animationDuration={280}>
                  <LabelList
                    dataKey="Despesas"
                    content={endLabel('Despesas', '#a97c20', series.length - 1) as never}
                  />
                </Line>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Scale size={17} className="text-brand-600" />
              <h2 className="text-base font-semibold">Sua meta em destaque</h2>
            </div>
            {goalForSnapshot ? (
              <div className="mt-3">
                <div className="flex items-center justify-between gap-2">
                  <Link to="/metas" className="truncate text-sm font-medium text-ink-800 hover:underline">
                    {goalForSnapshot.title}
                  </Link>
                  <span className="text-xs font-semibold text-brand-700">
                    {goalForSnapshot.targetAmount > 0
                      ? `${Math.min(100, (goalForSnapshot.savedAmount / goalForSnapshot.targetAmount) * 100).toFixed(0)}%`
                      : '0%'}
                  </span>
                </div>
                <Progress
                  value={
                    goalForSnapshot.targetAmount > 0
                      ? (goalForSnapshot.savedAmount / goalForSnapshot.targetAmount) * 100
                      : 0
                  }
                  className="mt-2 h-2"
                  tone="accent"
                />
                <p className="mt-1 text-xs text-ink-500">
                  {formatCurrency(goalForSnapshot.savedAmount)} de {formatCurrency(goalForSnapshot.targetAmount)}
                </p>
              </div>
            ) : canGoals ? (
              <p className="mt-3 text-sm text-ink-500">
                Nenhuma meta ainda.{' '}
                <Link to="/metas" className="font-medium text-brand-700 underline">
                  Criar meta
                </Link>
              </p>
            ) : (
              <p className="mt-3 text-sm text-ink-500">
                Metas fazem parte dos planos pagos.{' '}
                <Link to="/planos" className="font-medium text-brand-700 underline">
                  Ver planos
                </Link>
              </p>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-semibold">Sugestão rápida</h2>
            <p className="mt-2 text-sm text-ink-600">
              {alerts.length > 0
                ? `${alerts[0]?.categoryName} está em ${(alerts[0]?.percent ?? 0).toFixed(0)}% do teto. Ajuste o próximo gasto para fechar o mês com folga.`
                : summary.balance > 0
                  ? `Sobraram ${formatCurrency(summary.balance)} neste mês. Considere transformar parte em aporte na sua meta.`
                  : byCategory[0]
                    ? `Sua maior despesa foi ${byCategory[0].name} (${byCategory[0].share.toFixed(0)}%). Revise se dá para recuar sem perder qualidade de vida.`
                    : 'Cadastre seus lançamentos para receber uma sugestão personalizada.'}
            </p>
          </Card>
        </div>
      </div>

      {subscriptions.length > 0 ? (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-300/60 px-5 py-3">
            <div className="flex items-center gap-2">
              <Repeat size={17} className="text-brand-600" />
              <div>
                <h2 className="text-base font-semibold">Radar de assinaturas</h2>
                <p className="text-xs text-ink-500">
                  Cobranças que se repetem todo mês nos últimos 6 meses.
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold tabular-nums">
                {formatCurrency(subscriptionTotals.monthly)}/mês
              </p>
              <p className="text-xs text-ink-500">{formatCurrency(subscriptionTotals.annual)} por ano</p>
            </div>
          </div>

          <div className="grid gap-x-8 gap-y-2 px-5 py-4 sm:grid-cols-2">
            {subscriptions.slice(0, 8).map((subscription) => (
              <div key={subscription.key} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate text-ink-700">{subscription.title}</span>
                <span className="text-[11px] text-ink-400">{subscription.monthsSeen}×</span>
                <span className="w-24 text-right tabular-nums text-ink-800">
                  {formatCurrency(subscription.monthlyAmount)}
                </span>
              </div>
            ))}
          </div>

          <p className="border-t border-ink-300/50 px-5 py-2.5 text-[11px] leading-relaxed text-ink-500">
            Detectado automaticamente pelo histórico. Se algo aí já foi cancelado,{' '}
            <Link to="/lancamentos" className="font-medium text-brand-700 underline">
              revise os lançamentos
            </Link>{' '}
            — o radar se ajusta sozinho.
          </p>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-300/60 px-5 py-3">
          <h2 className="text-base font-semibold">Lançamentos recentes</h2>
          <Link to="/lancamentos" className="text-xs font-medium text-brand-700 hover:underline">
            Ver todos
          </Link>
        </div>
        {recent.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="Seu mês está em branco"
              description="Registre uma receita ou despesa — depois os gráficos se montam sozinhos."
              action={
                <>
                  <Link to="/lancamentos?novo=1">
                    <Button size="sm">
                      <Plus size={14} /> Primeiro lançamento
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => demoMutation.mutate()}
                    disabled={demoMutation.isPending}
                  >
                    <Sparkles size={14} /> {demoMutation.isPending ? 'Carregando…' : 'Ver com dados de exemplo'}
                  </Button>
                </>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-ink-300/40">
            {recent.map((transaction) => (
              <div key={transaction.id} className="flex items-center gap-3 px-5 py-2.5">
                <span
                  className={`grid h-8 w-8 place-items-center rounded-lg ${
                    transaction.type === 'income' ? 'bg-brand-100 text-brand-700' : 'bg-accent-100 text-accent-800'
                  }`}
                >
                  {transaction.type === 'income' ? <ArrowUpCircle size={16} /> : <ArrowDownCircle size={16} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-medium text-ink-800">{transaction.title}</p>
                    {transaction.installmentTotal && transaction.installmentIndex ? (
                      <Badge tone="info">
                        {transaction.installmentIndex}/{transaction.installmentTotal}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-ink-400">
                    {transaction.categoryName} · {formatDate(transaction.date)}
                  </p>
                </div>
                <Badge tone={transaction.status === 'paid' ? 'success' : 'warning'}>
                  {transaction.status === 'paid' ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                  {transaction.status === 'paid' ? 'Pago' : 'Pendente'}
                </Badge>
                <span
                  className={`w-28 text-right text-sm font-medium tabular-nums ${
                    transaction.type === 'income' ? 'text-brand-700' : 'text-red-600'
                  }`}
                >
                  {transaction.type === 'income' ? '+' : '−'} {formatCurrency(transaction.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <OnboardingModal open={onboardingOpen} onClose={() => setOnboardingOpen(false)} />
      <MonthlySnapshotModal
        open={snapshotOpen}
        onClose={() => setSnapshotOpen(false)}
        month={month}
        summary={summary}
        byCategory={byCategory}
        thermometer={thermometer}
        budgets={budgetRows}
        goal={goalForSnapshot}
        userName={user?.name}
      />
    </div>
  )
}

function lastInstallmentLabel(month: string | null): string | null {
  if (!month) return null
  const [year] = month.split('-')
  const short = monthShortLabel(month)
  return `${short}/${year?.slice(2) ?? ''}`
}
