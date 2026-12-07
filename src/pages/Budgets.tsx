import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, PiggyBank, Plus, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { parseAmount } from '@/lib/csv'
import { currentMonth, formatCurrency, monthLabel } from '@/lib/format'
import { budgetProgress, type BudgetProgress } from '@/lib/finance'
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

export function Budgets() {
  const queryClient = useQueryClient()
  const [month, setMonth] = useState(currentMonth())
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Budget | null>(null)
  const [deleting, setDeleting] = useState<Budget | null>(null)

  const [categoryId, setCategoryId] = useState('')
  const [limit, setLimit] = useState('')
  const [scope, setScope] = useState<'recurring' | 'month'>('recurring')
  const [error, setError] = useState('')

  const { data: budgets = [], isLoading } = useQuery({
    queryKey: ['budgets', month],
    queryFn: () => api.budgets.list(month),
  })

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions', { month }],
    queryFn: () => api.transactions.list({ month }),
  })

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: api.categories.list,
  })

  const expenseCategories = useMemo(
    () => categories.filter((category) => category.kind === 'expense'),
    [categories],
  )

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

  const availableCategories = useMemo(() => {
    const targetMonth = scope === 'month' ? month : null
    const taken = new Set(
      budgets
        .filter((budget) => budget.month === targetMonth && budget.id !== editing?.id)
        .map((budget) => budget.categoryId),
    )
    return expenseCategories.filter((category) => !taken.has(category.id))
  }, [budgets, expenseCategories, scope, month, editing])

  useEffect(() => {
    if (!formOpen) return
    setError('')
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

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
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

      {rows.some((row) => row.level !== 'ok') ? (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <AlertTriangle size={16} />
          {rows.filter((row) => row.level === 'danger').length > 0
            ? 'Há categorias com o teto ultrapassado.'
            : 'Há categorias próximas do teto (80% ou mais).'}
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
              title="Nenhum orçamento neste mês"
              description="Escolha uma categoria de despesa e defina um teto mensal. Você pode valer para todos os meses ou só para este."
              action={
                <Button size="sm" onClick={startCreate} disabled={expenseCategories.length === 0}>
                  <Plus size={14} /> Criar teto
                </Button>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-ink-300/40">
            {rows.map((budget) => (
              <div key={budget.id} className="px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-ink-800">{budget.categoryName}</p>
                    <Badge tone={budget.month === null ? 'neutral' : 'brand'}>
                      {budget.month === null ? 'Todos os meses' : monthLabel(budget.month)}
                    </Badge>
                    {budget.level !== 'ok' ? (
                      <Badge tone={budget.level === 'danger' ? 'danger' : 'warning'}>
                        {budget.level === 'danger' ? 'Limite atingido' : 'Atenção'}
                      </Badge>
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

                <div className="mt-2 flex items-end justify-between gap-3 text-sm">
                  <p className="text-ink-500">
                    <span className="font-medium text-ink-800">{formatCurrency(budget.spent)}</span> de{' '}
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
                    {budget.percent.toFixed(0)}%
                  </p>
                </div>
                <Progress
                  value={budget.percent}
                  tone={budget.level === 'danger' ? 'danger' : budget.level === 'warning' ? 'warning' : 'brand'}
                  className="mt-1.5 h-2"
                />
                {budget.percent >= 80 ? (
                  <p className="mt-1 text-[11px] text-ink-500">
                    {budget.percent >= 100
                      ? `Você passou ${formatCurrency(budget.spent - budget.limitAmount)} do teto.`
                      : `Restam ${formatCurrency(budget.limitAmount - budget.spent)} para o teto.`}
                  </p>
                ) : null}
              </div>
            ))}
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
        <form id="budget-form" className="space-y-4" onSubmit={onSubmit}>
          <Field label="Categoria">
            <Select
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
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

          <Field label="Teto mensal" htmlFor="limit">
            <Input
              id="limit"
              inputMode="decimal"
              placeholder="0,00"
              value={limit}
              onChange={(event) => setLimit(event.target.value)}
              required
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
