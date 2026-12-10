import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  CalendarClock,
  Download,
  FileText,
  Plus,
  Repeat,
  Scale,
  Sparkles,
  Wallet,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '@/lib/api'
import { addMonths, currentMonth, formatCurrency, formatDate, monthLabel, monthShortLabel } from '@/lib/format'
import {
  budgetProgress,
  bucketSummary,
  expensesByCategory,
  monthlySeries,
  summarize,
} from '@/lib/finance'
import { detectSubscriptions, subscriptionsTotal } from '@/lib/subscriptions'
import { exportReportPdf, exportTransactionsToXlsx } from '@/lib/export'
import { canExportData, EXPORT_UPGRADE_HINT } from '@/lib/catalog'
import { useAuth } from '@/stores/auth'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import { Badge, Button, Card, EmptyState, PageHeader, Progress, Skeleton, StatCard } from '@/components/ui'
import { MonthPicker } from '@/components/MonthPicker'

export function Dashboard() {
  const [month, setMonth] = useState(currentMonth())
  const user = useAuth((state) => state.user)
  const { data: planAccess } = usePlanAccess()
  const canExport = planAccess
    ? planAccess.resources.exportData === true
    : canExportData(user?.plan)

  const { data: transactions = [], isLoading } = useQuery({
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
    enabled: planAccess ? planAccess.resources.budgets === true : false,
  })

  const range = useMemo(() => {
    const start = `${addMonths(month, -5)}-01`
    const end = `${addMonths(month, 1)}-01`
    return { start, end }
  }, [month])

  const { data: rangeTransactions = [] } = useQuery({
    queryKey: ['transactions-range', range.start, range.end],
    queryFn: () => api.transactions.list({ startDate: range.start, endDate: range.end }),
  })

  const summary = useMemo(() => summarize(transactions), [transactions])
  const byCategory = useMemo(() => expensesByCategory(transactions, categories), [transactions, categories])
  const thermometer = useMemo(() => bucketSummary(transactions, categories), [transactions, categories])
  const budgetRows = useMemo(() => budgetProgress(budgets, transactions), [budgets, transactions])
  const alerts = budgetRows.filter((budget) => budget.level !== 'ok')
  const pending = transactions.filter((transaction) => transaction.status === 'pending')

  const series = useMemo(() => {    const points = monthlySeries(rangeTransactions)
    const months: string[] = []
    for (let index = 5; index >= 0; index -= 1) months.push(addMonths(month, -index))
    return months.map((key) => {
      const found = points.find((point) => point.month === key)
      return {
        month: monthShortLabel(key),
        Receitas: found?.income ?? 0,
        Despesas: found?.expense ?? 0,
      }
    })
  }, [rangeTransactions, month])

  const recent = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 7)

  const subscriptions = useMemo(() => detectSubscriptions(rangeTransactions), [rangeTransactions])
  const subscriptionTotals = useMemo(() => subscriptionsTotal(subscriptions), [subscriptions])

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

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
            label="Saldo do mês"
            value={formatCurrency(summary.balance)}
            tone={summary.balance >= 0 ? 'brand' : 'danger'}
            icon={<Wallet size={16} />}
            hint={summary.balance >= 0 ? 'Sobrou para metas e projetos' : 'Atenção: gastos acima das receitas'}
          />
          <StatCard
            label="Pendências"
            value={String(summary.pendingCount)}
            tone="warning"
            icon={<CalendarClock size={16} />}
            hint={`${formatCurrency(summary.pendingExpense)} em contas a pagar`}
          />
        </div>
      )}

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
                title="Nenhuma despesa paga neste mês"
                description="Cadastre seus lançamentos para ver a distribuição por categoria."
                action={
                  <Link to="/lancamentos?novo=1">
                    <Button size="sm">
                      <Plus size={14} /> Adicionar lançamento
                    </Button>
                  </Link>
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
              <BarChart data={series} barGap={6}>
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
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Receitas" fill="#0e7c66" radius={[4, 4, 0, 0]} maxBarSize={34} />
                <Bar dataKey="Despesas" fill="#e9c46a" radius={[4, 4, 0, 0]} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <AlertTriangle size={17} className={alerts.length > 0 ? 'text-amber-500' : 'text-ink-400'} />
              <h2 className="text-base font-semibold">Alertas de orçamento</h2>
            </div>
            {alerts.length === 0 ? (
              <p className="mt-3 text-sm text-ink-500">
                Nenhum teto em risco.{' '}
                <Link to="/orcamentos" className="font-medium text-brand-700 underline">
                  Definir orçamentos
                </Link>
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {alerts.slice(0, 4).map((budget) => (
                  <div key={budget.id}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="truncate font-medium text-ink-700">{budget.categoryName}</span>
                      <Badge tone={budget.level === 'danger' ? 'danger' : 'warning'}>
                        {budget.percent.toFixed(0)}%
                      </Badge>
                    </div>
                    <Progress
                      value={budget.percent}
                      tone={budget.level === 'danger' ? 'danger' : 'warning'}
                      className="mt-1.5"
                    />
                    <p className="mt-1 text-[11px] text-ink-400">
                      {formatCurrency(budget.spent)} de {formatCurrency(budget.limitAmount)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <CalendarClock size={17} className="text-ink-500" />
              <h2 className="text-base font-semibold">Contas pendentes</h2>
            </div>
            {pending.length === 0 ? (
              <p className="mt-3 text-sm text-ink-500">Nada pendente neste mês. 👌</p>
            ) : (
              <div className="mt-3 space-y-2">
                {pending.slice(0, 4).map((transaction) => (
                  <div key={transaction.id} className="flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink-700">{transaction.title}</p>
                      <p className="text-[11px] text-ink-400">{formatDate(transaction.date)}</p>
                    </div>
                    <span
                      className={
                        transaction.type === 'expense'
                          ? 'tabular-nums text-red-600'
                          : 'tabular-nums text-brand-700'
                      }
                    >
                      {formatCurrency(transaction.amount)}
                    </span>
                  </div>
                ))}
                <Link to="/lancamentos" className="mt-2 inline-block text-xs font-medium text-brand-700 underline">
                  Ver todos os lançamentos
                </Link>
              </div>
            )}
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
              description="Comece registrando uma receita ou despesa. Depois os gráficos se montam sozinhos."
              action={
                <Link to="/lancamentos?novo=1">
                  <Button size="sm">
                    <Plus size={14} /> Primeiro lançamento
                  </Button>
                </Link>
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
                  <p className="truncate text-sm font-medium text-ink-800">{transaction.title}</p>
                  <p className="text-[11px] text-ink-400">
                    {transaction.categoryName} · {formatDate(transaction.date)}
                  </p>
                </div>
                <Badge tone={transaction.status === 'paid' ? 'success' : 'warning'}>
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
    </div>
  )
}
