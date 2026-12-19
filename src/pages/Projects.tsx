import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  CalendarDays,
  CheckCircle2,
  KanbanSquare,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { goalProgress } from '@/lib/finance'
import type { Goal, Project, Task, TaskStatus } from '@/types'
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
  Textarea,
} from '@/components/ui'

const COLUMNS: Array<{ status: TaskStatus; label: string; tone: string; ring: string }> = [
  { status: 'todo', label: 'Quero fazer', tone: 'bg-ink-300/25 text-ink-600', ring: 'border-ink-300' },
  { status: 'planned', label: 'Planejando', tone: 'bg-blue-100 text-blue-700', ring: 'border-blue-300' },
  { status: 'doing', label: 'Fazendo', tone: 'bg-amber-100 text-amber-800', ring: 'border-amber-300' },
  { status: 'done', label: 'Feito', tone: 'bg-emerald-100 text-emerald-700', ring: 'border-emerald-300' },
]

export function Projects() {
  const queryClient = useQueryClient()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [projectFormOpen, setProjectFormOpen] = useState(false)
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [deletingProject, setDeletingProject] = useState<Project | null>(null)
  const [taskModal, setTaskModal] = useState<{ status: TaskStatus; task?: Task } | null>(null)
  const [dragging, setDragging] = useState<Task | null>(null)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [goalId, setGoalId] = useState('')
  const [projectError, setProjectError] = useState('')

  const [taskTitle, setTaskTitle] = useState('')
  const [taskDueDate, setTaskDueDate] = useState('')
  const [taskStatus, setTaskStatus] = useState<TaskStatus>('todo')
  const [taskError, setTaskError] = useState('')

  const { data: projects = [], isLoading } = useQuery({ queryKey: ['projects'], queryFn: api.projects.list })
  const { data: goals = [] } = useQuery({
    queryKey: ['goals'],
    queryFn: api.goals.list,
    retry: 0,
  })
  const isDemoActive = projects.some((project) => project.isDemo)
  const selectedGoal = selectedGoalSafe(projects, selectedId, goals)

  const selected = useMemo(
    () => projects.find((project) => project.id === selectedId) ?? projects[0] ?? null,
    [projects, selectedId],
  )

  useEffect(() => {
    if (!selectedId && projects[0]) setSelectedId(projects[0].id)
  }, [projects, selectedId])

  useEffect(() => {
    if (!projectFormOpen) return
    setProjectError('')
    if (editingProject) {
      setTitle(editingProject.title)
      setDescription(editingProject.description ?? '')
      setGoalId(editingProject.goalId ?? '')
    } else {
      setTitle('')
      setDescription('')
      setGoalId('')
    }
  }, [projectFormOpen, editingProject])

  useEffect(() => {
    if (!taskModal) return
    setTaskError('')
    if (taskModal.task) {
      setTaskTitle(taskModal.task.title)
      setTaskDueDate(taskModal.task.dueDate ? taskModal.task.dueDate.slice(0, 10) : '')
      setTaskStatus(taskModal.task.status)
    } else {
      setTaskTitle('')
      setTaskDueDate('')
      setTaskStatus(taskModal.status)
    }
  }, [taskModal])

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['projects'] })
  }

  const saveProject = useMutation({
    mutationFn: async () => {
      if (title.trim().length < 2) throw new Error('Informe o nome do projeto.')
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        goalId: goalId || null,
      }
      if (editingProject) return api.projects.update(editingProject.id, payload)
      return api.projects.create(payload)
    },
    onSuccess: (project) => {
      toast.success(editingProject ? 'Projeto atualizado.' : 'Projeto criado.')
      setSelectedId(project.id)
      setProjectFormOpen(false)
      setEditingProject(null)
      invalidate()
    },
    onError: (error: Error) => setProjectError(error.message),
  })

  const removeProject = useMutation({
    mutationFn: (id: string) => api.projects.remove(id),
    onSuccess: () => {
      toast.success('Projeto removido.')
      setDeletingProject(null)
      setSelectedId(null)
      invalidate()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const saveTask = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error('Selecione um projeto.')
      if (taskTitle.trim().length < 2) throw new Error('Informe o nome da tarefa.')

      if (taskModal?.task) {
        return api.projects.updateTask(selected.id, taskModal.task.id, {
          title: taskTitle.trim(),
          status: taskStatus,
          dueDate: taskDueDate || null,
        })
      }

      return api.projects.createTask(selected.id, {
        title: taskTitle.trim(),
        status: taskStatus,
        dueDate: taskDueDate || null,
      })
    },
    onSuccess: () => {
      toast.success(taskModal?.task ? 'Tarefa atualizada.' : 'Tarefa criada.')
      setTaskModal(null)
      invalidate()
    },
    onError: (error: Error) => setTaskError(error.message),
  })

  const moveTask = useMutation({
    mutationFn: ({ task, status }: { task: Task; status: TaskStatus }) =>
      api.projects.updateTask(task.projectId, task.id, { status }),
    onSuccess: () => invalidate(),
    onError: (error: Error) => toast.error(error.message),
  })

  const removeTask = useMutation({
    mutationFn: (task: Task) => api.projects.removeTask(task.projectId, task.id),
    onSuccess: () => {
      toast.success('Tarefa removida.')
      invalidate()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const demoMutation = useMutation({
    mutationFn: api.users.addDemo,
    onSuccess: (result) => {
      toast.success(`Dados de exemplo carregados: ${result.projects} projeto(s).`)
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

  function invalidateAll() {
    void queryClient.invalidateQueries({ queryKey: ['projects'] })
    void queryClient.invalidateQueries({ queryKey: ['goals'] })
    void queryClient.invalidateQueries({ queryKey: ['budgets'] })
    void queryClient.invalidateQueries({ queryKey: ['transactions'] })
    void queryClient.invalidateQueries({ queryKey: ['transactions-range'] })
    void queryClient.invalidateQueries({ queryKey: ['users', 'streak'] })
  }

  function startCreateProject() {
    setEditingProject(null)
    setProjectFormOpen(true)
  }

  function startEditProject(project: Project) {
    setEditingProject(project)
    setProjectFormOpen(true)
  }

  const doneCount = selected ? selected.tasks.filter((task) => task.status === 'done').length : 0
  const totalCount = selected?.tasks.length ?? 0
  const progress = totalCount > 0 ? (doneCount / totalCount) * 100 : 0

  return (
    <div className="space-y-5">
      <PageHeader
        title="Projetos"
        description="Organize iniciativas pessoais em um Kanban e conecte cada uma a uma meta financeira."
        actions={
          <Button onClick={startCreateProject}>
            <Plus size={15} /> Novo projeto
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

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<KanbanSquare size={22} />}
          title="Da vontade ao plano"
          description="Crie um projeto para organizar uma viagem, um curso ou uma reforma e conecte-o a uma meta."
          action={
            <>
              <Button size="sm" onClick={startCreateProject}>
                <Plus size={14} /> Criar projeto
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
        <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
          <Card className="h-fit p-2">
            <p className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-ink-400">
              Seus projetos
            </p>
            <div className="space-y-0.5">
              {projects.map((project) => {
                const done = project.tasks.filter((task) => task.status === 'done').length
                const isActive = selected?.id === project.id
                const linkedGoal = project.goalId ? goals.find((goal) => goal.id === project.goalId) : null
                return (
                  <button
                    key={project.id}
                    onClick={() => setSelectedId(project.id)}
                    className={`w-full rounded-lg px-2.5 py-2 text-left transition-colors ${
                      isActive ? 'bg-brand-100 text-brand-800' : 'text-ink-600 hover:bg-canvas'
                    }`}
                  >
                    <p className="truncate text-sm font-medium">{project.title}</p>
                    <p className="text-[11px] text-ink-400">
                      {done}/{project.tasks.length} tarefas
                    </p>
                    {linkedGoal ? (
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-accent-700">
                        <Target size={10} /> {linkedGoal.title} · {goalProgress(linkedGoal).toFixed(0)}%
                      </p>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </Card>

          {selected ? (
            <div className="space-y-4">
              <Card className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-semibold">{selected.title}</h2>
                      <Badge tone={progress >= 100 ? 'success' : 'brand'}>{progress.toFixed(0)}%</Badge>
                    </div>
                    {selected.description ? (
                      <p className="mt-1 text-sm text-ink-500">{selected.description}</p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-500">
                      <span>
                        {doneCount} de {totalCount} tarefas concluídas
                      </span>
                    </div>
                    {selectedGoal ? (
                      <div className="mt-3 max-w-md rounded-lg border border-brand-200 bg-brand-50/50 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="inline-flex items-center gap-1.5 font-medium text-ink-800">
                            <Target size={14} className="text-brand-600" /> {selectedGoal.title}
                          </span>
                          <Badge tone={goalProgress(selectedGoal) >= 100 ? 'success' : 'brand'}>
                            {goalProgress(selectedGoal).toFixed(0)}%
                          </Badge>
                        </div>
                        <Progress value={goalProgress(selectedGoal)} className="mt-2 h-2" tone="accent" markers />
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-ink-500">
                          <span>Meta vinculada ao projeto</span>
                          <Link to="/metas" className="font-medium text-brand-700 underline">Ver meta</Link>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-ink-500">
                        Sem meta vinculada.{' '}
                        <button
                          type="button"
                          className="font-medium text-brand-700 underline"
                          onClick={() => startEditProject(selected)}
                        >
                          Conectar a uma meta
                        </button>
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => startEditProject(selected)} aria-label="Editar projeto">
                      <Pencil size={15} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeletingProject(selected)} aria-label="Remover projeto">
                      <Trash2 size={15} className="text-red-500" />
                    </Button>
                  </div>
                </div>
              </Card>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {COLUMNS.map((column) => {
                  const tasks = selected.tasks.filter((task) => task.status === column.status)
                  return (
                    <div
                      key={column.status}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={() => {
                        if (dragging && dragging.status !== column.status) {
                          moveTask.mutate({ task: dragging, status: column.status })
                        }
                        setDragging(null)
                      }}
                      className={`rounded-card border bg-canvas/60 p-2 ${column.ring}`}
                    >
                      <div className="flex items-center justify-between px-1 py-1">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${column.tone}`}>
                          {column.label}
                        </span>
                        <span className="text-[11px] text-ink-400">{tasks.length}</span>
                      </div>

                      <div className="space-y-2">
                        {tasks.map((task) => (
                          <div
                            key={task.id}
                            draggable
                            onDragStart={() => setDragging(task)}
                            onDragEnd={() => setDragging(null)}
                            className="group cursor-grab rounded-lg border border-ink-300/70 bg-surface p-2.5 shadow-sm active:cursor-grabbing"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p
                                className={`text-sm ${
                                  task.status === 'done' ? 'text-ink-400 line-through' : 'text-ink-800'
                                }`}
                              >
                                {task.title}
                              </p>
                              <div className="flex shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                                <button
                                  className="rounded p-1 text-ink-400 hover:bg-canvas hover:text-ink-700"
                                  onClick={() => setTaskModal({ status: task.status, task })}
                                  aria-label="Editar tarefa"
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"
                                  onClick={() => removeTask.mutate(task)}
                                  aria-label="Remover tarefa"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                            {task.dueDate ? (
                              <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-ink-400">
                                <CalendarDays size={11} /> {formatDate(task.dueDate)}
                              </p>
                            ) : null}
                            {column.status === 'doing' ? (
                              <button
                                className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:underline"
                                onClick={() => moveTask.mutate({ task, status: 'done' })}
                              >
                                <CheckCircle2 size={11} /> Concluir
                              </button>
                            ) : null}
                          </div>
                        ))}

                        <button
                          onClick={() => setTaskModal({ status: column.status })}
                          className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-ink-300 px-2 py-2 text-xs text-ink-500 hover:border-brand-400 hover:text-brand-700"
                        >
                          <Plus size={13} /> Adicionar
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : null}
        </div>
      )}

      <Modal
        open={projectFormOpen}
        onClose={() => {
          setProjectFormOpen(false)
          setEditingProject(null)
        }}
        title={editingProject ? 'Editar projeto' : 'Novo projeto'}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setProjectFormOpen(false)
                setEditingProject(null)
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" form="project-form" disabled={saveProject.isPending}>
              {saveProject.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
          </>
        }
      >
        <form
          id="project-form"
          className="space-y-4"
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            setProjectError('')
            saveProject.mutate()
          }}
        >
          {!editingProject && goals.length > 0 ? (
            <div>
              <p className="mb-1.5 text-xs font-medium text-ink-600">Criar a partir de uma meta:</p>
              <div className="flex flex-wrap gap-1.5">
                {goals
                  .filter((goal) => goal.status !== 'completed')
                  .slice(0, 5)
                  .map((goal) => (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => {
                        if (!title.trim()) setTitle(goal.title)
                        setGoalId(goal.id)
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-ink-300 px-2.5 py-1 text-[11px] text-ink-700 transition-colors hover:border-brand-400 hover:bg-brand-50"
                    >
                      <Target size={11} /> {goal.title}
                    </button>
                  ))}
              </div>
            </div>
          ) : null}
          <Field label="Nome do projeto" htmlFor="project-title">
            <Input
              id="project-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Viagem, reforma, curso…"
              required
            />
          </Field>
          <Field label="Descrição" htmlFor="project-description">
            <Textarea
              id="project-description"
              rows={2}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Opcional"
            />
          </Field>
          <Field label="Meta financeira vinculada" hint="Opcional: conecta o projeto a uma meta e mostra o progresso dela aqui.">
            <Select value={goalId} onChange={(event) => setGoalId(event.target.value)}>
              <option value="">Nenhuma</option>
              {goals.map((goal: Goal) => (
                <option key={goal.id} value={goal.id}>
                  {goal.title}
                </option>
              ))}
            </Select>
          </Field>
          {projectError ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{projectError}</p> : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(taskModal)}
        onClose={() => setTaskModal(null)}
        title={taskModal?.task ? 'Editar tarefa' : 'Nova tarefa'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setTaskModal(null)}>
              Cancelar
            </Button>
            <Button type="submit" form="task-form" disabled={saveTask.isPending}>
              {saveTask.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
          </>
        }
      >
        <form
          id="task-form"
          className="space-y-4"
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            setTaskError('')
            saveTask.mutate()
          }}
        >
          <Field label="Tarefa" htmlFor="task-title">
            <Input
              id="task-title"
              value={taskTitle}
              onChange={(event) => setTaskTitle(event.target.value)}
              placeholder="O que precisa ser feito?"
              required
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Prazo" htmlFor="task-due">
              <Input id="task-due" type="date" value={taskDueDate} onChange={(event) => setTaskDueDate(event.target.value)} />
            </Field>
            <Field label="Coluna">
              <Select value={taskStatus} onChange={(event) => setTaskStatus(event.target.value as TaskStatus)}>
                {COLUMNS.map((column) => (
                  <option key={column.status} value={column.status}>
                    {column.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {taskError ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{taskError}</p> : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(deletingProject)}
        onClose={() => setDeletingProject(null)}
        title="Remover projeto"
        description={deletingProject ? `"${deletingProject.title}" e suas tarefas serão removidos.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeletingProject(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => deletingProject && removeProject.mutate(deletingProject.id)}
              disabled={removeProject.isPending}
            >
              Remover
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">Essa ação não pode ser desfeita.</p>
      </Modal>
    </div>
  )
}

function selectedGoalSafe(projects: Project[], selectedId: string | null, goals: Goal[]): Goal | null {
  const project = projects.find((item) => item.id === selectedId) ?? projects[0] ?? null
  if (!project?.goalId) return null
  return goals.find((goal) => goal.id === project.goalId) ?? null
}
