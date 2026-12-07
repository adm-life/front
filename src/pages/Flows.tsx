import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Instagram,
  MessageSquare,
  MoreHorizontal,
  Plus,
  Search,
  Sparkles,
  Workflow,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import type { Flow, FlowStatus } from '@/lib/mock'
import { Badge, Button, Card, EmptyState, Input, Modal, PageHeader, Skeleton, Switch } from '@/components/ui'
import { cn } from '@/lib/utils'
import { formatCompact, timeAgo } from '@/lib/format'

const tone = { active: 'success', paused: 'warning', draft: 'neutral' } as const
const label = { active: 'Ativa', paused: 'Pausada', draft: 'Rascunho' } as const

const templates = [
  {
    id: 'comment_to_dm',
    icon: Instagram,
    title: 'Comentário → DM',
    text: 'Quem comentar uma palavra recebe o link no direct.',
    badge: 'Mais usado',
  },
  {
    id: 'keyword',
    icon: MessageSquare,
    title: 'Palavra-chave na DM',
    text: 'Responde uma palavra específica com mensagem e botão.',
  },
  {
    id: 'welcome',
    icon: Sparkles,
    title: 'Boas-vindas',
    text: 'Recebe quem fala com você pela primeira vez.',
  },
]

export function Flows() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | FlowStatus>('all')
  const [modal, setModal] = useState(false)
  const [newName, setNewName] = useState('')
  const [templateKey, setTemplateKey] = useState('comment_to_dm')

  const { data = [], isLoading } = useQuery({ queryKey: ['flows'], queryFn: api.listFlows })

  const toggle = useMutation({
    mutationFn: ({ id, next }: { id: string; next: FlowStatus }) => api.setFlowStatus(id, next),
    onSuccess: (flow) => {
      queryClient.setQueryData<Flow[]>(['flows'], (current = []) =>
        current.map((item) => (item.id === flow.id ? flow : item)),
      )
      toast.success(flow.status === 'active' ? 'Automação ativada.' : 'Automação pausada.')
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const create = useMutation({
    mutationFn: (input: { name: string; templateKey: string }) =>
      api.createFlow({ name: input.name, templateKey: input.templateKey }),
    onSuccess: (flow) => {
      queryClient.setQueryData<Flow[]>(['flows'], (current = []) => [flow, ...current])
      setModal(false)
      setNewName('')
      navigate(`/flows/${flow.id}`)
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const filtered = useMemo(() => {
    return data.filter((flow) => {
      const matchesQuery = `${flow.name} ${flow.trigger}`.toLowerCase().includes(query.toLowerCase())
      const matchesStatus = status === 'all' || flow.status === status
      return matchesQuery && matchesStatus
    })
  }, [data, query, status])

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 lg:p-6">
      <PageHeader
        title="Automações"
        description="Fluxos que respondem, capturam e vendem no direct."
        actions={
          <Button onClick={() => setModal(true)}>
            <Plus size={16} /> Nova automação
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search size={16} className="pointer-events-none absolute left-3 top-3 text-ink-400" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar automação…"
            className="pl-9"
            aria-label="Buscar automação"
          />
        </div>
        <div className="flex gap-1 rounded-lg bg-white p-1 text-xs shadow-card">
          {([
            ['all', 'Todas'],
            ['active', 'Ativas'],
            ['paused', 'Pausadas'],
            ['draft', 'Rascunhos'],
          ] as const).map(([value, text]) => (
            <button
              key={value}
              onClick={() => setStatus(value)}
              className={cn(
                'rounded-md px-2.5 py-1.5 font-medium transition-colors',
                status === value ? 'bg-brand-600 text-white' : 'text-ink-500 hover:text-ink-900',
              )}
            >
              {text}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Card key={index} className="p-5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="mt-3 h-3 w-full" />
              <Skeleton className="mt-2 h-3 w-2/3" />
              <Skeleton className="mt-6 h-9 w-full" />
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Workflow size={26} />}
          title="Nenhuma automação encontrada"
          description={data.length === 0 ? 'Comece com um template pronto — leva menos de 3 minutos.' : 'Ajuste a busca ou o filtro de status.'}
          action={
            <Button onClick={() => setModal(true)}>
              <Plus size={16} /> Criar automação
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((flow) => (
            <Card key={flow.id} className="group flex flex-col p-5 transition-shadow hover:shadow-float">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
                    <Workflow size={19} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold">{flow.name}</h3>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink-500">{flow.description}</p>
                  </div>
                </div>
                <button className="rounded-lg p-1 text-ink-400 hover:bg-canvas" aria-label="Mais opções">
                  <MoreHorizontal size={17} />
                </button>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <Badge tone={tone[flow.status]}>{label[flow.status]}</Badge>
                <span className="truncate rounded-full bg-canvas px-2 py-0.5 text-[11px] text-ink-500">{flow.trigger}</span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-y border-ink-300/60 py-3 text-center">
                {[
                  ['Execuções', flow.runs],
                  ['Mensagens', flow.messages],
                  ['Cliques', flow.clicks],
                ].map(([name, value]) => (
                  <div key={String(name)}>
                    <p className="text-sm font-semibold tabular-nums">{formatCompact(Number(value))}</p>
                    <p className="text-[10px] uppercase tracking-wide text-ink-400">{name}</p>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={flow.status === 'active'}
                    onChange={(checked) => toggle.mutate({ id: flow.id, next: checked ? 'active' : 'paused' })}
                    label={`Ativar ${flow.name}`}
                  />
                  <span className="text-[11px] text-ink-400">editado {timeAgo(flow.updatedAt)}</span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => navigate(`/flows/${flow.id}`)}>
                  Editar <ArrowRight size={14} />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title="Nova automação"
        description="Comece com um template ou crie do zero."
        width="max-w-2xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(false)}>
              Cancelar
            </Button>
            <Button
              disabled={newName.trim().length < 2 || create.isPending}
              onClick={() =>
                create.mutate({
                  name: newName.trim() || 'Nova automação',
                  templateKey,
                })
              }
            >
              {create.isPending ? 'Criando…' : 'Criar fluxo'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {templates.map((template) => (
            <button
              key={template.id}
              onClick={() => {
                setNewName(template.title)
                setTemplateKey(template.id)
              }}
              className={cn(
                'flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-colors',
                newName === template.title ? 'border-brand-600 bg-brand-50/60' : 'border-ink-300/70 hover:border-brand-300',
              )}
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-100 text-brand-700">
                <template.icon size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="text-sm font-medium">{template.title}</span>
                  {template.badge ? <Badge tone="brand">{template.badge}</Badge> : null}
                </span>
                <span className="mt-0.5 block text-xs text-ink-500">{template.text}</span>
              </span>
            </button>
          ))}

          <div className="pt-2">
            <label className="text-sm font-medium" htmlFor="flow-name">
              Nome do fluxo
            </label>
            <Input
              id="flow-name"
              className="mt-1.5"
              placeholder="Ex.: Link do Reels de dezembro"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
            />
          </div>
        </div>
      </Modal>
    </div>
  )
}
