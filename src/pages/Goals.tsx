import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  CalendarDays,
  CheckCircle2,
  Copy,
  KanbanSquare,
  Link2,
  Pencil,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Unlink,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { parseAmount } from '@/lib/csv'
import { addMonths, currentMonth, daysUntil, formatCurrency, formatDate, formatPercent } from '@/lib/format'
import { averageMonthlyExpense, goalProgress, requiredMonthlyContribution } from '@/lib/finance'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import type { Goal, GoalStatus, GoalTemplate } from '@/types'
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
  Segmented,
  Select,
  Skeleton,
  StatCard,
  Textarea,
} from '@/components/ui'
import { GoalOrbit, milestoneReached } from '@/components/Orbit'

const EXAMPLE_MONTHLY_EXPENSE = 2000

function inputNumber(value: number): string {
  return value.toFixed(2).replace('.', ',')
}

function monthDiffFromNow(deadline: string): number {
  if (!deadline) return 0
  const target = deadline.slice(0, 7)
  let current = currentMonth()
  let months = 0
  while (current < target && months < 600) {
    current = addMonths(current, 1)
    months += 1
  }
  return Math.max(1, months)
}

export function Goals() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { data: planAccess } = usePlanAccess()
  const canProjects = planAccess ? planAccess.resources.projects === true : false
  const canReadTransactions = planAccess ? planAccess.resources.transactions === true : true

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)
  const [deleting, setDeleting] = useState<Goal | null>(null)
  const [contributing, setContributing] = useState<Goal | null>(null)
  const [contribution, setContribution] = useState('')
  const [contributionError, setContributionError] = useState('')
  const [shareGoal, setShareGoal] = useState<Goal | null>(null)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [targetAmount, setTargetAmount] = useState('')
  const [savedAmount, setSavedAmount] = useState('')
  const [deadline, setDeadline] = useState('')
  const [status, setStatus] = useState<GoalStatus>('active')
  const [template, setTemplate] = useState<GoalTemplate>(null)
  const [emergencyMonths, setEmergencyMonths] = useState<3 | 6 | 12>(6)
  const [touched, setTouched] = useState<{ title?: boolean; target?: boolean }>({})
  const [error, setError] = useState('')

  const { data: goals = [], isLoading } = useQuery({ queryKey: ['goals'], queryFn: api.goals.list })
  const { data: selic } = useQuery({
    queryKey: ['integrations', 'selic'],
    queryFn: api.integrations.selic,
    retry: 0,
    staleTime: 30 * 60 * 1000,
  })

  const nowMonth = currentMonth()
  const expenseRange = useMemo(
    () => ({ start: `${addMonths(nowMonth, -3)}-01`, end: `${nowMonth}-01` }),
    [nowMonth],
  )
  const expenseMonths = useMemo(
    () => [addMonths(nowMonth, -3), addMonths(nowMonth, -2), addMonths(nowMonth, -1)],
    [nowMonth],
  )
  const { data: expenseHistory = [] } = useQuery({
    queryKey: ['transactions-range', expenseRange.start, expenseRange.end],
    queryFn: () => api.transactions.list({ startDate: expenseRange.start, endDate: expenseRange.end }),
    enabled: canReadTransactions,
  })

  const historicalAverage = useMemo(
    () => averageMonthlyExpense(expenseHistory, expenseMonths),
    [expenseHistory, expenseMonths],
  )
  const usingExampleExpense = historicalAverage <= 0
  const estimateAverage = usingExampleExpense ? EXAMPLE_MONTHLY_EXPENSE : historicalAverage
  const annualRate = selic?.latest?.value ?? 10

  const activeShareGoal = shareGoal ? goals.find((goal) => goal.id === shareGoal.id) ?? shareGoal : null

  const stats = useMemo(() => {
    const active = goals.filter((goal) => goal.status === 'active')
    return {
      totalTarget: goals.reduce((total, goal) => total + goal.targetAmount, 0),
      totalSaved: goals.reduce((total, goal) => total + goal.savedAmount, 0),
      active: active.length,
      completed: goals.filter((goal) => goal.status === 'completed').length,
    }
  }, [goals])

  const isDemoActive = goals.some((goal) => goal.isDemo)

  const parsedTarget = parseAmount(targetAmount)
  const parsedSaved = savedAmount ? parseAmount(savedAmount) : 0
  const formDeadlineMonths = deadline ? monthDiffFromNow(deadline) : 0
  const suggestedContribution = useMemo(() => {
    if (!deadline || !Number.isFinite(parsedTarget) || parsedTarget <= 0) return 0
    const initial = Number.isFinite(parsedSaved) && parsedSaved > 0 ? parsedSaved : 0
    return requiredMonthlyContribution({
      target: parsedTarget,
      initial,
      annualRatePercent: annualRate,
      months: formDeadlineMonths,
    })
  }, [deadline, parsedTarget, parsedSaved, annualRate, formDeadlineMonths])

  const formErrors = useMemo(() => {
    const next: Record<string, string> = {}
    if (title.trim().length < 2) next['title'] = 'Dê um nome para a meta. Ex.: Viagem dos sonhos.'
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) next['target'] = 'Informe um valor alvo maior que zero.'
    return next
  }, [title, parsedTarget])

  useEffect(() => {
    if (!formOpen) return
    setError('')
    setTouched({})
    if (editing) {
      setTitle(editing.title)
      setDescription(editing.description ?? '')
      setTargetAmount(String(editing.targetAmount).replace('.', ','))
      setSavedAmount(String(editing.savedAmount).replace('.', ','))
      setDeadline(editing.deadline ? editing.deadline.slice(0, 10) : '')
      setStatus(editing.status)
      setTemplate(editing.template === 'emergency' ? 'emergency' : null)
      setEmergencyMonths(
        editing.emergencyMonths === 3 || editing.emergencyMonths === 12 ? editing.emergencyMonths : 6,
      )
    } else {
      setTitle('')
      setDescription('')
      setTargetAmount('')
      setSavedAmount('')
      setDeadline('')
      setStatus('active')
      setTemplate(null)
      setEmergencyMonths(6)
    }
  }, [formOpen, editing])

  const saveMutation = useMutation({
    mutationFn: async () => {
      const target = Math.abs(parseAmount(targetAmount))
      const saved = savedAmount ? Math.abs(parseAmount(savedAmount)) : 0
      if (title.trim().length < 2) throw new Error('Informe o nome da meta.')
      if (!Number.isFinite(target) || target <= 0) throw new Error('Informe um valor alvo maior que zero.')

      const hasDeadline = Boolean(deadline)
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        targetAmount: target,
        savedAmount: Number.isFinite(saved) ? saved : 0,
        deadline: deadline || null,
        status,
        monthlyContribution: hasDeadline ? Number(suggestedContribution.toFixed(2)) : null,
        expectedAnnualRate: hasDeadline ? annualRate : null,
        template,
        emergencyMonths: template === 'emergency' ? emergencyMonths : null,
      }

      if (editing) return api.goals.update(editing.id, payload)
      return api.goals.create(payload)
    },
    onSuccess: () => {
      toast.success(editing ? 'Meta atualizada.' : 'Meta criada.')
      setFormOpen(false)
      setEditing(null)
      void queryClient.invalidateQueries({ queryKey: ['goals'] })
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
    onError: (mutationError: Error) => setError(mutationError.message),
  })

  const contributeMutation = useMutation({
    mutationFn: async () => {
      if (!contributing) throw new Error('Meta inválida.')
      const value = Math.abs(parseAmount(contribution))
      if (!Number.isFinite(value) || value <= 0) throw new Error('Informe um valor maior que zero.')
      return api.goals.addContribution(contributing.id, { amount: value })
    },
    onSuccess: (result) => {
      toast.success('Aporte registrado.')
      if (result.goal.status === 'completed') toast.success('Meta concluída! O anel fechou e o ponto chegou ao centro. 🎉')
      setContributing(null)
      setContribution('')
      setContributionError('')
      void queryClient.invalidateQueries({ queryKey: ['goals'] })
      void queryClient.invalidateQueries({ queryKey: ['users', 'streak'] })
    },
    onError: (mutationError: Error) => setContributionError(mutationError.message),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.goals.remove(id),
    onSuccess: () => {
      toast.success('Meta removida.')
      setDeleting(null)
      void queryClient.invalidateQueries({ queryKey: ['goals'] })
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
  })

  const projectMutation = useMutation({
    mutationFn: (goal: Goal) =>
      api.projects.create({
        title: goal.title,
        description: goal.description ?? 'Projeto criado a partir de uma meta.',
        goalId: goal.id,
      }),
    onSuccess: () => {
      toast.success('Projeto criado a partir da meta.')
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
      navigate('/projetos')
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
  })

  const shareMutation = useMutation({
    mutationFn: (id: string) => api.goals.share(id),
    onSuccess: () => {
      toast.success('Link de apoio gerado. Só o progresso fica visível.')
      void queryClient.invalidateQueries({ queryKey: ['goals'] })
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
  })

  const unshareMutation = useMutation({
    mutationFn: (id: string) => api.goals.unshare(id),
    onSuccess: () => {
      toast.success('Link de acompanhamento revogado.')
      void queryClient.invalidateQueries({ queryKey: ['goals'] })
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
  })

  const demoMutation = useMutation({
    mutationFn: api.users.addDemo,
    onSuccess: (result) => {
      toast.success(`Dados de exemplo carregados: ${result.goals} meta(s) e ${result.projects} projeto(s).`)
      void queryClient.invalidateQueries({ queryKey: ['goals'] })
      void queryClient.invalidateQueries({ queryKey: ['budgets'] })
      void queryClient.invalidateQueries({ queryKey: ['transactions'] })
      void queryClient.invalidateQueries({ queryKey: ['transactions-range'] })
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
      void queryClient.invalidateQueries({ queryKey: ['users', 'streak'] })
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
  })

  const clearDemoMutation = useMutation({
    mutationFn: api.users.clearDemo,
    onSuccess: () => {
      toast.success('Dados de exemplo removidos.')
      void queryClient.invalidateQueries({ queryKey: ['goals'] })
      void queryClient.invalidateQueries({ queryKey: ['budgets'] })
      void queryClient.invalidateQueries({ queryKey: ['transactions'] })
      void queryClient.invalidateQueries({ queryKey: ['transactions-range'] })
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
      void queryClient.invalidateQueries({ queryKey: ['users', 'streak'] })
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
  })

  function applyEmergencyTemplate(months: 3 | 6 | 12) {
    setEmergencyMonths(months)
    if (!title.trim() || title === 'Reserva de emergência') setTitle('Reserva de emergência')
    setTargetAmount(inputNumber(estimateAverage * months))
    setTouched({})
  }

  function switchTemplate(next: GoalTemplate) {
    setTemplate(next)
    if (next === 'emergency') applyEmergencyTemplate(emergencyMonths)
  }

  function openContribute(goal: Goal) {
    setContributing(goal)
    setContributionError('')
    const remaining = Math.max(0, goal.targetAmount - goal.savedAmount)
    const suggested = goal.monthlyContribution && goal.monthlyContribution > 0 ? goal.monthlyContribution : 0
    const prefill = suggested > 0 ? Math.min(suggested, remaining > 0 ? remaining : suggested) : 0
    setContribution(prefill > 0 ? inputNumber(prefill) : '')
  }

  function shareUrl(token: string): string {
    return `${window.location.origin}/meta/${token}`
  }

  async function copyShareLink(token: string) {
    const url = shareUrl(token)
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Link copiado.')
    } catch {
      toast.info('Copie o link manualmente.')
    }
  }

  const completed = editing ? parsedSaved >= parsedTarget && parsedTarget > 0 : false

  return (
    <div className="space-y-5">
      <PageHeader
        title="Metas"
        description="Dê um destino ao dinheiro que sobra. Acompanhe cada objetivo com aportes."
        actions={
          <Button
            onClick={() => {
              setEditing(null)
              setFormOpen(true)
            }}
          >
            <Plus size={15} /> Nova meta
          </Button>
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
        <StatCard
          label="Total das metas"
          value={formatCurrency(stats.totalTarget)}
          tone="brand"
          icon={<Target size={16} />}
        />
        <StatCard
          label="Já guardado"
          value={formatCurrency(stats.totalSaved)}
          tone="success"
          icon={<TrendingUp size={16} />}
          hint={stats.totalTarget > 0 ? `${((stats.totalSaved / stats.totalTarget) * 100).toFixed(0)}% do total` : undefined}
        />
        <StatCard
          label="Metas ativas"
          value={String(stats.active)}
          tone="warning"
          hint={`${stats.completed} concluída(s)`}
        />
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1].map((index) => (
            <Skeleton key={index} className="h-48" />
          ))}
        </div>
      ) : goals.length === 0 ? (
        <EmptyState
          icon={<Target size={22} />}
          title="Dê um destino ao que sobra"
          description="Crie uma meta — viagem, curso ou reserva de emergência — e veja quanto guardar por mês."
          action={
            <>
              <Button
                size="sm"
                onClick={() => {
                  setEditing(null)
                  setFormOpen(true)
                }}
              >
                <Plus size={14} /> Criar meta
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
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((goal) => {
            const progress = goalProgress(goal)
            const remaining = Math.max(0, goal.targetAmount - goal.savedAmount)
            const days = daysUntil(goal.deadline)
            const suggested = goal.monthlyContribution ?? 0
            const missingContributions = suggested > 0 && remaining > 0 ? Math.ceil(remaining / suggested) : null
            const milestone = milestoneReached(progress)
            const isEmergency = goal.template === 'emergency'
            const coverageMonths = !usingExampleExpense && historicalAverage > 0
              ? goal.savedAmount / historicalAverage
              : null
            return (
              <Card key={goal.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-3">
                    {progress > 0 ? (
                      <span key={`${goal.id}-${milestone ?? 0}`} className={milestone ? 'orbit-celebrate' : undefined}>
                        <GoalOrbit
                          progress={progress}
                          completed={goal.status === 'completed' || progress >= 100}
                          size={52}
                        />
                      </span>
                    ) : null}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-base font-semibold">{goal.title}</h3>
                        <Badge
                          tone={
                            goal.status === 'completed' ? 'success' : goal.status === 'archived' ? 'neutral' : 'brand'
                          }
                        >
                          {goal.status === 'completed' ? (
                            <>
                              <CheckCircle2 size={11} /> Concluída
                            </>
                          ) : goal.status === 'archived' ? (
                            'Arquivada'
                          ) : (
                            'Ativa'
                          )}
                        </Badge>
                        {isEmergency ? (
                          <Badge tone="warning">
                            <ShieldCheck size={11} /> Reserva de emergência · {goal.emergencyMonths ?? 6} meses
                          </Badge>
                        ) : null}
                        {goal.isDemo ? <Badge tone="accent">Exemplo</Badge> : null}
                      </div>
                      {goal.description ? <p className="mt-0.5 text-sm text-ink-500">{goal.description}</p> : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setEditing(goal)
                        setFormOpen(true)
                      }}
                      aria-label="Editar"
                    >
                      <Pencil size={15} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleting(goal)} aria-label="Remover">
                      <Trash2 size={15} className="text-red-500" />
                    </Button>
                  </div>
                </div>

                <div className="mt-4 flex items-end justify-between gap-2 text-sm">
                  <p>
                    <span className="text-lg font-semibold tabular-nums">{formatCurrency(goal.savedAmount)}</span>
                    <span className="text-ink-500"> de {formatCurrency(goal.targetAmount)}</span>
                  </p>
                  <p className="text-2xl font-semibold tabular-nums text-brand-700">{progress.toFixed(0)}%</p>
                </div>
                <Progress value={progress} className="mt-2 h-2.5" tone={progress >= 100 ? 'brand' : 'accent'} markers />

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink-500">
                  {goal.deadline ? (
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays size={13} /> {formatDate(goal.deadline)}
                      {days !== null ? (
                        <span className={days < 0 ? 'text-red-600' : days <= 30 ? 'text-amber-600' : ''}>
                          ({days < 0 ? `${Math.abs(days)} dias atrás` : `${days} dias`})
                        </span>
                      ) : null}
                    </span>
                  ) : (
                    <span>Sem prazo definido</span>
                  )}
                  {remaining > 0 ? (
                    <span>
                      {missingContributions !== null && suggested > 0
                        ? `Faltam ${missingContributions} aporte(s) de ${formatCurrency(suggested)} · restam ${formatCurrency(remaining)}`
                        : `Faltam ${formatCurrency(remaining)}`}
                    </span>
                  ) : (
                    <span className="font-medium text-emerald-700">Meta alcançada 🎉</span>
                  )}
                </div>

                {suggested > 0 && goal.status !== 'completed' ? (
                  <p className="mt-2 inline-flex flex-wrap items-center gap-1 text-xs text-brand-700">
                    <Sparkles size={12} /> Aporte sugerido: <strong>{formatCurrency(suggested)}/mês</strong>
                    {goal.expectedAnnualRate ? (
                      <span className="text-ink-500">a {formatPercent(goal.expectedAnnualRate, 1)} ao ano</span>
                    ) : null}
                  </p>
                ) : null}
                {isEmergency ? (
                  <p className="mt-1 text-xs text-ink-500">
                    {usingExampleExpense
                      ? `Usando despesa de exemplo de ${formatCurrency(EXAMPLE_MONTHLY_EXPENSE)}/mês para estimar a reserva.`
                      : coverageMonths !== null
                        ? `Cobertura: ${coverageMonths.toFixed(1)} de ${goal.emergencyMonths ?? 6} meses de despesas (${formatPercent(Math.min(100, (coverageMonths / (goal.emergencyMonths ?? 6)) * 100), 0)}).`
                        : `Cobertura: ${formatPercent(progress, 0)} do valor alvo.`}
                  </p>
                ) : null}

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openContribute(goal)}
                    disabled={goal.status === 'completed'}
                  >
                    <Plus size={14} /> Registrar aporte
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setShareGoal(goal)}>
                    <Share2 size={14} /> Compartilhar progresso
                  </Button>
                  {canProjects && goal.status !== 'completed' ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => projectMutation.mutate(goal)}
                      disabled={projectMutation.isPending}
                    >
                      <KanbanSquare size={14} /> Virar projeto
                    </Button>
                  ) : null}
                  {goal.status === 'completed' ? (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                      <CheckCircle2 size={14} /> Objetivo concluído
                    </span>
                  ) : null}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false)
          setEditing(null)
        }}
        title={editing ? 'Editar meta' : 'Nova meta'}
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
            <Button type="submit" form="goal-form" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
          </>
        }
      >
        <form
          id="goal-form"
          className="space-y-4"
          noValidate
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            setTouched({ title: true, target: true })
            setError('')
            if (Object.keys(formErrors).length > 0) return
            saveMutation.mutate()
          }}
        >
          {!editing ? (
            <div className="space-y-2">
              <p className="text-sm font-medium text-ink-800">Tipo de meta</p>
              <Segmented
                className="w-full"
                value={template === 'emergency' ? 'emergency' : 'custom'}
                onChange={(value) => switchTemplate(value === 'emergency' ? 'emergency' : null)}
                options={[
                  { value: 'custom', label: 'Meta comum' },
                  { value: 'emergency', label: 'Reserva de emergência' },
                ]}
              />
              {template === 'emergency' ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                  <p className="text-xs font-medium text-amber-900">Quanto custa a sua paz?</p>
                  <p className="mt-1 text-xs text-amber-800/90">
                    {usingExampleExpense
                      ? `Ainda não há histórico: usando exemplo de ${formatCurrency(EXAMPLE_MONTHLY_EXPENSE)}/mês de despesas.`
                      : `Sua média de despesas dos últimos 3 meses é ${formatCurrency(historicalAverage)}/mês.`}
                  </p>
                  <div className="mt-2">
                    <Segmented
                      value={String(emergencyMonths)}
                      onChange={(value) => applyEmergencyTemplate(Number(value) as 3 | 6 | 12)}
                      options={[
                        { value: '3', label: '3 meses' },
                        { value: '6', label: '6 meses' },
                        { value: '12', label: '12 meses' },
                      ]}
                    />
                  </div>
                  <p className="mt-2 text-sm font-semibold text-amber-900">
                    Reserva sugerida: {formatCurrency(estimateAverage * emergencyMonths)} ({emergencyMonths} meses)
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}

          <Field label="Nome da meta" htmlFor="goal-title" error={touched.title ? formErrors['title'] : undefined}>
            <Input
              id="goal-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, title: true }))}
              placeholder="Reserva de emergência, curso, viagem…"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Valor alvo"
              htmlFor="goal-target"
              error={touched.target ? formErrors['target'] : undefined}
              hint={
                template === 'emergency'
                  ? `${emergencyMonths} meses de despesas`
                  : 'Quanto você quer juntar no total.'
              }
            >
              <Input
                id="goal-target"
                inputMode="decimal"
                value={targetAmount}
                onChange={(event) => setTargetAmount(event.target.value)}
                onBlur={() => setTouched((current) => ({ ...current, target: true }))}
                placeholder="0,00"
              />
            </Field>
            <Field label="Já guardado" htmlFor="goal-saved">
              <Input
                id="goal-saved"
                inputMode="decimal"
                value={savedAmount}
                onChange={(event) => setSavedAmount(event.target.value)}
                placeholder="0,00"
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Prazo" htmlFor="goal-deadline">
              <Input
                id="goal-deadline"
                type="date"
                value={deadline}
                onChange={(event) => setDeadline(event.target.value)}
              />
            </Field>
            <Field label="Status">
              <Select value={status} onChange={(event) => setStatus(event.target.value as GoalStatus)}>
                <option value="active">Ativa</option>
                <option value="completed">Concluída</option>
                <option value="archived">Arquivada</option>
              </Select>
            </Field>
          </div>

          {suggestedContribution > 0 && formDeadlineMonths > 0 ? (
            <div className="rounded-lg border border-brand-200 bg-brand-50/50 p-3 text-sm">
              <p className="text-ink-700">
                Para chegar em <strong>{formatDate(deadline)}</strong> ({formDeadlineMonths} meses), guarde{' '}
                <strong className="text-brand-800">{formatCurrency(suggestedContribution)} por mês</strong> a{' '}
                {formatPercent(annualRate, 2)} ao ano.
              </p>
              <p className="mt-1 text-[11px] text-ink-500">
                Aporte sugerido com juros compostos e taxa constante{selic?.latest ? ' (Selic atual do BCB)' : ''}. Você pode
                editar o valor depois.
              </p>
            </div>
          ) : (
            <p className="rounded-lg bg-canvas px-3 py-2 text-xs text-ink-500">
              Defina um prazo e um valor alvo para ver o aporte mensal sugerido — a mesma conta do “Quanto preciso” das
              Projeções.
            </p>
          )}

          {template === 'emergency' && parsedTarget > 0 ? (
            <p className="rounded-lg bg-canvas px-3 py-2 text-xs text-ink-600">
              Cobertura atual: <strong>{formatPercent(Math.min(100, (Math.max(0, parsedSaved) / parsedTarget) * 100), 0)}</strong>
              {!usingExampleExpense && historicalAverage > 0
                ? ` · ${(Math.max(0, parsedSaved) / historicalAverage).toFixed(1)} meses de despesas cobertos`
                : ''}
              .
            </p>
          ) : null}

          <Field label="Descrição" htmlFor="goal-description">
            <Textarea
              id="goal-description"
              rows={2}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Opcional"
            />
          </Field>

          {completed ? (
            <p className="rounded-lg bg-emerald-100 px-3 py-2 text-xs text-emerald-700">
              Com esse valor guardado, a meta já fica concluída.
            </p>
          ) : null}

          {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(contributing)}
        onClose={() => {
          setContributing(null)
          setContributionError('')
        }}
        title="Registrar aporte"
        description={contributing ? `Adicionar valor à meta "${contributing.title}".` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setContributing(null)}>
              Cancelar
            </Button>
            <Button onClick={() => contributeMutation.mutate()} disabled={contributeMutation.isPending}>
              {contributeMutation.isPending ? 'Salvando…' : 'Adicionar'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {contributing?.monthlyContribution && contributing.monthlyContribution > 0 ? (
            <p className="rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-800">
              Aporte sugerido para esta meta: <strong>{formatCurrency(contributing.monthlyContribution)}/mês</strong>. Já
              deixamos o campo preenchido — ajuste se quiser.
            </p>
          ) : null}
          <Field label="Valor do aporte" htmlFor="contribution">
            <Input
              id="contribution"
              inputMode="decimal"
              placeholder="0,00"
              value={contribution}
              onChange={(event) => setContribution(event.target.value)}
              autoFocus
            />
          </Field>
          {contributionError ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{contributionError}</p> : null}
        </div>
      </Modal>

      <Modal
        open={Boolean(activeShareGoal)}
        onClose={() => setShareGoal(null)}
        title="Compartilhar progresso"
        description="Convide 1 pessoa para apoiar esta meta. Ela vê apenas o nome, o percentual e o valor arrecadado — sem acesso às suas contas."
        footer={
          activeShareGoal?.shareToken ? (
            <>
              <Button variant="secondary" onClick={() => setShareGoal(null)}>
                Fechar
              </Button>
              <Button
                variant="danger"
                onClick={() => unshareMutation.mutate(activeShareGoal.id)}
                disabled={unshareMutation.isPending}
              >
                <Unlink size={14} /> {unshareMutation.isPending ? 'Revogando…' : 'Revogar link'}
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setShareGoal(null)}>
                Fechar
              </Button>
              <Button
                onClick={() => activeShareGoal && shareMutation.mutate(activeShareGoal.id)}
                disabled={shareMutation.isPending}
              >
                <Link2 size={14} /> {shareMutation.isPending ? 'Gerando…' : 'Gerar link de apoio'}
              </Button>
            </>
          )
        }
      >
        {activeShareGoal ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-ink-300/70 bg-canvas/60 p-3">
              <p className="text-sm font-medium text-ink-800">{activeShareGoal.title}</p>
              <p className="mt-1 text-xs text-ink-500">
                {goalProgress(activeShareGoal).toFixed(0)}% · {formatCurrency(activeShareGoal.savedAmount)} arrecadados
              </p>
              <Progress value={goalProgress(activeShareGoal)} className="mt-2 h-2" tone="accent" />
            </div>
            {activeShareGoal.shareToken ? (
              <>
                <Field label="Link de acompanhamento" hint="O link é somente leitura e atualiza sozinho quando o valor muda.">
                  <div className="flex gap-2">
                    <Input readOnly value={shareUrl(activeShareGoal.shareToken)} onFocus={(event) => event.target.select()} />
                    <Button variant="secondary" onClick={() => void copyShareLink(activeShareGoal.shareToken ?? '')}>
                      <Copy size={14} /> Copiar
                    </Button>
                  </div>
                </Field>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`Estou acompanhando minha meta "${activeShareGoal.title}" no Kalisto: ${shareUrl(activeShareGoal.shareToken)}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex text-xs font-medium text-brand-700 underline"
                >
                  Enviar convite pelo WhatsApp
                </a>
                <p className="text-[11px] leading-relaxed text-ink-500">
                  Quem receber vê apenas nome, percentual e valor arrecadado. Se quiser parar de compartilhar, revogue o link
                  — ele deixa de funcionar na hora.
                </p>
              </>
            ) : (
              <p className="text-sm text-ink-600">
                Gere um link de apoio e envie para alguém de confiança. O convite é opcional e você pode revogar quando
                quiser.
              </p>
            )}
          </div>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Remover meta"
        description={deleting ? `"${deleting.title}" será removida.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => deleting && deleteMutation.mutate(deleting.id)}>
              Remover
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">O histórico de aportes dessa meta deixa de ser exibido.</p>
      </Modal>
    </div>
  )
}
