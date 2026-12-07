import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, CheckCircle2, Pencil, Plus, Target, Trash2, TrendingUp } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { parseAmount } from '@/lib/csv'
import { daysUntil, formatCurrency, formatDate } from '@/lib/format'
import { goalProgress } from '@/lib/finance'
import type { Goal, GoalStatus } from '@/types'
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
  Textarea,
} from '@/components/ui'

export function Goals() {
  const queryClient = useQueryClient()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)
  const [deleting, setDeleting] = useState<Goal | null>(null)
  const [contributing, setContributing] = useState<Goal | null>(null)
  const [contribution, setContribution] = useState('')

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [targetAmount, setTargetAmount] = useState('')
  const [savedAmount, setSavedAmount] = useState('')
  const [deadline, setDeadline] = useState('')
  const [status, setStatus] = useState<GoalStatus>('active')
  const [error, setError] = useState('')

  const { data: goals = [], isLoading } = useQuery({ queryKey: ['goals'], queryFn: api.goals.list })

  const stats = useMemo(() => {
    const active = goals.filter((goal) => goal.status === 'active')
    return {
      totalTarget: goals.reduce((total, goal) => total + goal.targetAmount, 0),
      totalSaved: goals.reduce((total, goal) => total + goal.savedAmount, 0),
      active: active.length,
      completed: goals.filter((goal) => goal.status === 'completed').length,
    }
  }, [goals])

  useEffect(() => {
    if (!formOpen) return
    setError('')
    if (editing) {
      setTitle(editing.title)
      setDescription(editing.description ?? '')
      setTargetAmount(String(editing.targetAmount).replace('.', ','))
      setSavedAmount(String(editing.savedAmount).replace('.', ','))
      setDeadline(editing.deadline ? editing.deadline.slice(0, 10) : '')
      setStatus(editing.status)
    } else {
      setTitle('')
      setDescription('')
      setTargetAmount('')
      setSavedAmount('')
      setDeadline('')
      setStatus('active')
    }
  }, [formOpen, editing])

  const saveMutation = useMutation({
    mutationFn: async () => {
      const target = Math.abs(parseAmount(targetAmount))
      const saved = savedAmount ? Math.abs(parseAmount(savedAmount)) : 0
      if (!title.trim()) throw new Error('Informe o nome da meta.')
      if (!Number.isFinite(target) || target <= 0) throw new Error('Informe um valor alvo maior que zero.')

      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        targetAmount: target,
        savedAmount: Number.isFinite(saved) ? saved : 0,
        deadline: deadline || null,
        status,
      }

      if (editing) return api.goals.update(editing.id, payload)
      return api.goals.create(payload)
    },
    onSuccess: () => {
      toast.success(editing ? 'Meta atualizada.' : 'Meta criada.')
      setFormOpen(false)
      setEditing(null)
      void queryClient.invalidateQueries({ queryKey: ['goals'] })
    },
    onError: (mutationError: Error) => setError(mutationError.message),
  })

  const contributeMutation = useMutation({
    mutationFn: async () => {
      if (!contributing) throw new Error('Meta inválida.')
      const value = Math.abs(parseAmount(contribution))
      if (!Number.isFinite(value) || value <= 0) throw new Error('Informe um valor maior que zero.')

      const newSaved = contributing.savedAmount + value
      const completed = newSaved >= contributing.targetAmount
      return api.goals.update(contributing.id, {
        title: contributing.title,
        description: contributing.description,
        targetAmount: contributing.targetAmount,
        savedAmount: newSaved,
        deadline: contributing.deadline,
        status: completed ? 'completed' : contributing.status,
      })
    },
    onSuccess: () => {
      toast.success('Aporte registrado.')
      setContributing(null)
      setContribution('')
      void queryClient.invalidateQueries({ queryKey: ['goals'] })
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.goals.remove(id),
    onSuccess: () => {
      toast.success('Meta removida.')
      setDeleting(null)
      void queryClient.invalidateQueries({ queryKey: ['goals'] })
    },
    onError: (mutationError: Error) => toast.error(mutationError.message),
  })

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
          title="Nenhuma meta cadastrada"
          description="Crie uma meta financeira — como juntar para um curso, uma viagem ou sua reserva de emergência."
          action={
            <Button
              size="sm"
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
            >
              <Plus size={14} /> Criar meta
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((goal) => {
            const progress = goalProgress(goal)
            const remaining = Math.max(0, goal.targetAmount - goal.savedAmount)
            const days = daysUntil(goal.deadline)
            return (
              <Card key={goal.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-base font-semibold">{goal.title}</h3>
                      <Badge
                        tone={
                          goal.status === 'completed' ? 'success' : goal.status === 'archived' ? 'neutral' : 'brand'
                        }
                      >
                        {goal.status === 'completed' ? 'Concluída' : goal.status === 'archived' ? 'Arquivada' : 'Ativa'}
                      </Badge>
                    </div>
                    {goal.description ? <p className="mt-0.5 text-sm text-ink-500">{goal.description}</p> : null}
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

                <div className="mt-4 flex items-end justify-between text-sm">
                  <p>
                    <span className="text-lg font-semibold tabular-nums">{formatCurrency(goal.savedAmount)}</span>
                    <span className="text-ink-500"> de {formatCurrency(goal.targetAmount)}</span>
                  </p>
                  <p className="text-xs font-semibold text-brand-700">{progress.toFixed(0)}%</p>
                </div>
                <Progress value={progress} className="mt-2 h-2" tone={progress >= 100 ? 'brand' : 'brand'} />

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
                  {remaining > 0 ? <span>Faltam {formatCurrency(remaining)}</span> : <span>Meta alcançada 🎉</span>}
                </div>

                <div className="mt-4 flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setContributing(goal)
                      setContribution('')
                    }}
                    disabled={goal.status === 'completed'}
                  >
                    <Plus size={14} /> Registrar aporte
                  </Button>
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
        <form id="goal-form" className="space-y-4" onSubmit={(event: FormEvent) => {
          event.preventDefault()
          setError('')
          saveMutation.mutate()
        }}>
          <Field label="Nome da meta" htmlFor="goal-title">
            <Input
              id="goal-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Reserva de emergência, curso, viagem…"
              required
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Valor alvo" htmlFor="goal-target">
              <Input
                id="goal-target"
                inputMode="decimal"
                value={targetAmount}
                onChange={(event) => setTargetAmount(event.target.value)}
                placeholder="0,00"
                required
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

          <Field label="Descrição" htmlFor="goal-description">
            <Textarea
              id="goal-description"
              rows={2}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Opcional"
            />
          </Field>

          {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(contributing)}
        onClose={() => setContributing(null)}
        title="Registrar aporte"
        description={contributing ? `Adicionar valor à meta "${contributing.title}".` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setContributing(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => contributeMutation.mutate()}
              disabled={contributeMutation.isPending}
            >
              {contributeMutation.isPending ? 'Salvando…' : 'Adicionar'}
            </Button>
          </>
        }
      >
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
