import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Clock, Pencil, PiggyBank, Plus, Sparkles, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { parseAmount } from '@/lib/csv'
import { addMonths, currentMonth, formatCurrency, monthLabel } from '@/lib/format'
import { averageSpendByCategory, budgetProgress, type BudgetProgress } from '@/lib/finance'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import type { Budget } from '@/types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Progress,
  Select,
  Skeleton,
  StatCard,
} from '@/components/ui'
import { MonthPicker } from '@/components/MonthPicker'

function inputNumber(value: number): string {
  return value.toFixed(2).replace('.', ',')
}

export function Budgets() {
  const queryClient = useQueryClient()
  const { data: planAccess } = usePlanAccess()
  const canReadTransactions = planAccess ? planAccess.resources.transactions === true : true
  const [month, setMonth] = useState(currentMonth())
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Budget | null>(null)
  const [deleting, setDeleting] = useState<Budget | null>(null)
  const limitRef = useRef<HTMLInputElement>(null)

  const [categoryId, setCategoryId] = useState('')
  const [limit, setLimit] = useState('')
  const [scope, setScope] = useState<'recurring' | 'month'>('recurring')
  const [limitTouched, setLimitTouched] = useState(false)
  const [error, setError] = useState('')

  const { data: budgets = [], isLoading } = useQuery({
    queryKey: ['budgets', month],
    queryFn: () => api.budgets.list(month),
  })

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions', { month }],
    queryFn: () => api.transactions.list({ month }),
    enabled: canReadTransactions,
  })

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: api.categories.list,
  })

  const historyRange = useMemo(
    () => ({
      start: `${addMonths(month, -3)}-01`,
      end: `${month}-01`,
    }),
    [month],
  )
  const historyMonths = useMemo(
    () => [addMonths(month, -3), addMonths(month, -2), addMonths(month, -1)],
    [month],
  )

  const { data: historyTransactions = [] } = useQuery({
    queryKey: ['transactions-range', historyRange.start, historyRange.end],
    queryFn: () => api.transactions.list({ startDate: historyRange.start, endDate: historyRange.end }),
    enabled: canReadTransactions,
  })

  const expenseCategories = useMemo(
    () => categories.filter((category) => category.kind === 'expense'),
    [categories],
  )

  const averageByCategory = useMemo(
    () => averageSpendByCategory(historyTransactions, historyMonths),
    [historyTransactions, historyMonths],
  )

  const currentSpendByCategory = useMemo(() => {
    const totals = new Map<string, number>()
    for (const transaction of transactions) {
      if (transaction.type !== 'expense' || transaction.status !== 'paid') continue
      totals.set(transaction.categoryId, (totals.get(transaction.categoryId) ?? 0) + transaction.amount)
    }
    return totals
  }, [transactions])

  const effective = useMemo(() => {
    const byCategory = new Map<string, Budget>()
    for (const budget of budgets) {
      if (budget.month === null) byCategory.set(budget.categoryId, budget)
    }
    for (const budget of budgets) {
      if (budget.month === month) byCategory.set(budget.categoryId, budget)
    }
    return [...byCategory.values()]
  }, [budgets, month])

  const rows = useMemo(() => budgetProgress(effective, transactions), [effective, transactions])

  const totalLimit = rows.reduce((total, row) => total + row.limitAmount, 0)
  const totalSpent = rows.reduce((total, row) => total + row.spent, 0)
  const isDemoActive = budgets.some((budget) => budget.isDemo)

  const availableCategories = useMemo(() => {
    const targetMonth = scope === 'month' ? month : null
    const taken = new Set(
      budgets
        .filter((budget) => budget.month === targetMonth && budget.id !== editing?.id)
        .map((budget) => budget.categoryId),
    )
    // Ordena pelas categorias com mais gasto no mês; depois pelas de maior média histórica.
    return expenseCategories
      .filter((category) => !taken.has(category.id))
      .sort((a, b) => {
        const current = (currentSpendByCategory.get(b.id) ?? 0) - (currentSpendByCategory.get(a.id) ?? 0)
        if (current !== 0) return current
        const avgA = averageByCategory.find((item) => item.categoryId === a.id)?.average ?? 0
        const avgB = averageByCategory.find((item) => item.categoryId === b.id)?.average ?? 0
        return avgB - avgA
      })
  }, [budgets, expenseCategories, scope, month, editing, currentSpendByCategory, averageByCategory])

  const selectedCategory = useMemo(
    () => expenseCategories.find((category) => category.id === categoryId) ?? null,
    [expenseCategories, categoryId],
  )
  const suggestion = useMemo(
    () => averageByCategory.find((item) => item.categoryId === categoryId) ?? null,
    [averageByCategory, categoryId],
  )

  useEffect(() => {
    if (!formOpen) return
    setError('')
    setLimitTouched(false)
    if (editing) {
      setCategoryId(editing.categoryId)
      setLimit(String(editing.limitAmount).replace('.', ','))
      setScope(editing.month === null ? 'recurring' : 'month')
    } else {
      setCategoryId(availableCategories[0]?.id ?? '')
      setLimit('')
      setScope('recurring')
    }
    // Só ao abrir o modal ou trocar de item — não a cada tecla digitada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formOpen, editing])

  useEffect(() => {
    if (!formOpen || editing) return
    if (!availableCategories.some((category) => category.id === categoryId)) {
      setCategoryId(availableCategories[0]?.id ?? '')
    }
  }, [availableCategories, categoryId, formOpen, editing])

  const parsedLimit = parseAmount(limit)
  const limitError =
    limitTouched && (!Number.isFinite(parsedLimit) || parsedLimit <= 0)
      ? 'Informe um teto maior que zero. Ex.: 450,00'
      : undefined

  const saveMutation = useMutation({
    mutationFn: async () => {
      const value = Math.abs(parseAmount(limit))
      if (!Number.isFinite(value) || value <= 0) throw new Error('Informe um teto maior que zero.')
      if (!categoryId) throw new Error('Selecione uma categoria.')

      const targetMonth = scope === 'month' ? month : null

      if (editing) {
        return api.budgets.update(editing.id, { limitAmount: value, month: targetMonth })
      }

      return api.budgets.create({ categoryId, limitAmount: value, month: targetMonth })
    },
    onSuccess: () => {
      toast.success(editing ? 'Orçamento atualizado.' : 'Orçamento criado.')
      setFormOpen(false)
      setEditing(null)
      void queryClient.invalidateQueries({ queryKey: ['budgets'] })
    },
    onError: (mutationError: Error) => setError(mutationError.message),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.budgets.remove(id),
    onSuccess: () => {
      toast.success('Orçamento removido.')
      setDeleting(null)
      void queryClient.invalidateQueries({ queryKey: ['budgets'] })
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
  })

  const demoMutation = useMutation({
    mutationFn: api.users.addDemo,
    onSuccess: (result) => {
      toast.success(`Dados de exemplo carregados: ${result.budgets} orçamento(s).`)
      invalidateAll()
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
  })

  const clearDemoMutation = useMutation({
    mutationFn: api.users.clearDemo,
    onSuccess: () => {
      toast.success('Dados de exemplo removidos.')
      invalidateAll()
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
  })

  function invalidateAll() {
    void queryClient.invalidateQueries({ queryKey: ['budgets'] })
    void queryClient.invalidateQueries({ queryKey: ['transactions'] })
    void queryClient.invalidateQueries({ queryKey: ['transactions-range'] })
    void queryClient.invalidateQueries({ queryKey: ['goals'] })
    void queryClient.invalidateQueries({ queryKey: ['projects'] })
    void queryClient.invalidateQueries({ queryKey: ['users', 'streak'] })
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    setLimitTouched(true)
    setError('')
    if (!Number.isFinite(parsedLimit) || parsedLimit <= 0) return
    saveMutation.mutate()
  }

  function startEdit(budget: BudgetProgress) {
    setEditing(budget)
    setFormOpen(true)
  }

  function startCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  const overBudgetCount = rows.filter((row) => row.level === 'danger').length
  const warningCount = rows.filter((row) => row.level === 'warning').length

  return (
    <div className="space-y-5">
      <PageHeader
        title="Orçamentos"
        description="Defina um teto por categoria. Avisamos aos 80% e quando o limite é ultrapassado."
        actions={
          <>
            <MonthPicker month={month} onChange={setMonth} />
            <Button onClick={startCreate} disabled={expenseCategories.length === 0}>
              <Plus size={15} /> Novo teto
            </Button>
          </>
        }
      />

      {isDemoActive ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent-200 bg-accent-50 px-3 py-2 text-sm text-accent-800">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles size={15} /> Você está vendo dados de exemplo (fictícios).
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

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Teto total" value={formatCurrency(totalLimit)} tone="brand" icon={<PiggyBank size={16} />} />
        <StatCard label="Usado" value={formatCurrency(totalSpent)} tone={totalSpent > totalLimit ? 'danger' : 'warning'} />
        <StatCard
          label="Disponível"
          value={formatCurrency(totalLimit - totalSpent)}
          tone={totalLimit - totalSpent < 0 ? 'danger' : 'success'}
          hint={
            totalLimit > 0
              ? totalLimit - totalSpent < 0
                ? `Teto estourado em ${formatCurrency(Math.abs(totalLimit - totalSpent))}`
                : `${((totalSpent / totalLimit) * 100).toFixed(0)}% do total`
              : 'Crie seu primeiro teto'
          }
        />
      </div>

      {overBudgetCount + warningCount > 0 ? (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            {overBudgetCount > 0
              ? `${overBudgetCount} categoria(s) com o teto ultrapassado.`
              : `${warningCount} categoria(s) próximas do teto (80% ou mais).`}{' '}
            {rows.find((row) => row.level !== 'ok')?.categoryName
              ? `Fique de olho em ${rows.find((row) => row.level !== 'ok')?.categoryName}.`
              : ''}
          </span>
        </div>
      ) : null}

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-4">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-16" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<PiggyBank size={22} />}
              title="Um orçamento que te avisa antes de estourar"
              description="Escolha uma categoria e defina um teto mensal — você pode valer para todos os meses ou só para este."
              action={
                <>
                  <Button size="sm" onClick={startCreate} disabled={expenseCategories.length === 0}>
                    <Plus size={14} /> Criar teto
                  </Button>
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
            {rows.map((budget) => {
              const available = budget.limitAmount - budget.spent
              const availableCategoriesAverage = averageByCategory.find(
                (item) => item.categoryId === budget.categoryId,
              )?.average
              return (
                <div key={budget.id} className="px-4 py-4 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-ink-800">{budget.categoryName}</p>
                      <Badge tone={budget.month === null ? 'neutral' : 'brand'}>
                        {budget.month === null ? 'Todos os meses' : monthLabel(budget.month)}
                      </Badge>
                      {budget.level !== 'ok' ? (
                        <Badge tone={budget.level === 'danger' ? 'danger' : 'warning'}>
                          {budget.level === 'danger' ? <AlertTriangle size={11} /> : <Clock size={11} />}
                          {budget.level === 'danger' ? 'Limite ultrapassado' : 'Atenção · 80%'}
                        </Badge>
                      ) : budget.isDemo ? (
                        <Badge tone="accent">Exemplo</Badge>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" onClick={() => startEdit(budget)} aria-label="Editar">
                        <Pencil size={15} />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleting(budget)} aria-label="Remover">
                        <Trash2 size={15} className="text-red-500" />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-ink-500">Disponível</p>
                      <p
                        className={`text-2xl font-semibold tabular-nums ${
                          available < 0 ? 'text-red-600' : 'text-brand-700'
                        }`}
                      >
                        {available < 0 ? '−' : ''}
                        {formatCurrency(Math.abs(available))}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-ink-600">
                        Usado <span className="font-semibold text-ink-800">{formatCurrency(budget.spent)}</span> de{' '}
                        {formatCurrency(budget.limitAmount)}
                      </p>
                      <p
                        className={`text-xs font-semibold tabular-nums ${
                          budget.level === 'danger'
                            ? 'text-red-600'
                            : budget.level === 'warning'
                              ? 'text-amber-700'
                              : 'text-brand-700'
                        }`}
                      >
                        {budget.percent.toFixed(0)}% do teto
                      </p>
                    </div>
                  </div>
                  <Progress
                    value={budget.percent}
                    tone={budget.level === 'danger' ? 'danger' : budget.level === 'warning' ? 'warning' : 'brand'}
                    className="mt-2 h-2.5"
                    markers
                  />
                  <div className="mt-1 flex items-center justify-between text-[10px] text-ink-400">
                    <span>0%</span>
                    <span className="-translate-x-2">80%</span>
                    <span>100%</span>
                  </div>
                  {budget.percent >= 80 ? (
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-600">
                      {budget.percent >= 100 ? (
                        <AlertTriangle size={13} className="text-red-600" />
                      ) : (
                        <Clock size={13} className="text-amber-600" />
                      )}
                      {budget.percent >= 100
                        ? `Você usou ${budget.percent.toFixed(0)}% do teto de ${budget.categoryName}. Passou ${formatCurrency(budget.spent - budget.limitAmount)}.`
                        : `Você usou ${budget.percent.toFixed(0)}% do teto de ${budget.categoryName}. Ainda restam ${formatCurrency(Math.max(0, available))}.`}
                    </p>
                  ) : availableCategoriesAverage ? (
                    <p className="mt-1 text-[11px] text-ink-400">
                      Sua média dos últimos 3 meses foi {formatCurrency(availableCategoriesAverage)}.
                    </p>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false)
          setEditing(null)
        }}
        title={editing ? 'Editar teto' : 'Novo teto de gastos'}
        description={editing ? 'Ajuste o valor ou o período do orçamento.' : 'Defina um limite para uma categoria.'}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setFormOpen(false)
                setEditing(null)
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" form="budget-form" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
          </>
        }
      >
        <form id="budget-form" className="space-y-4" onSubmit={onSubmit} noValidate>
          <Field label="Categoria" hint="Ordenadas pelas que mais gastam neste mês.">
            <Select
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value)
                setLimitTouched(false)
              }}
              disabled={Boolean(editing)}
            >
              {availableCategories.length === 0 && !editing ? <option value="">Nenhuma categoria livre</option> : null}
              {editing ? <option value={editing.categoryId}>{editing.categoryName}</option> : null}
              {availableCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </Field>

          {!editing && selectedCategory ? (
            <div className="rounded-lg border border-brand-200 bg-brand-50/50 p-3">
              {suggestion && suggestion.average > 0 ? (
                <>
                  <p className="text-sm text-ink-700">
                    Sua média dos últimos 3 meses em <strong>{selectedCategory.name}</strong> foi{' '}
                    <strong className="text-brand-800">{formatCurrency(suggestion.average)}</strong> por mês.
                  </p>
                  <p className="mt-1 text-xs text-ink-500">
                    Um teto realista parte dessa média: cabe no mês e não estoura na primeira semana.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={limit === inputNumber(suggestion.average) ? 'primary' : 'secondary'}
                      onClick={() => {
                        setLimit(inputNumber(suggestion.average))
                        setLimitTouched(true)
                      }}
                    >
                      Teto realista (sugerido): {formatCurrency(suggestion.average)}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setLimit('')
                        setLimitTouched(false)
                        limitRef.current?.focus()
                      }}
                    >
                      Teto sonho
                    </Button>
                  </div>
                </>
              ) : (
                <p className="text-xs leading-relaxed text-ink-600">
                  Ainda não há histórico de <strong>{selectedCategory.name}</strong> nos últimos 3 meses. Assim que você
                  tiver gastos, o teto realista aparece aqui. Por enquanto, escolha o seu teto sonho.
                </p>
              )}
            </div>
          ) : null}

          <Field
            label="Teto mensal"
            htmlFor="limit"
            error={limitError}
            hint={
              Number.isFinite(parsedLimit) && parsedLimit > 0
                ? formatCurrency(parsedLimit)
                : 'Você pode ajustar quando quiser.'
            }
          >
            <Input
              ref={limitRef}
              id="limit"
              inputMode="decimal"
              placeholder="0,00"
              value={limit}
              onChange={(event) => setLimit(event.target.value)}
              onBlur={() => setLimitTouched(true)}
              aria-invalid={Boolean(limitError)}
            />
          </Field>

          <Field label="Período">
            <Select value={scope} onChange={(event) => setScope(event.target.value as 'recurring' | 'month')}>
              <option value="recurring">Todos os meses</option>
              <option value="month">Somente {monthLabel(month)}</option>
            </Select>
          </Field>

          {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Remover orçamento"
        description={deleting ? `O teto de ${deleting.categoryName} será removido.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => deleting && deleteMutation.mutate(deleting.id)}
              disabled={deleteMutation.isPending}
            >
              Remover
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">Os lançamentos continuam intactos; apenas o teto deixa de ser acompanhado.</p>
      </Modal>
    </div>
  )
}
