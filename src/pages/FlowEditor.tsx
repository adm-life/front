import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import {
  ArrowLeft,
  Check,
  Clock,
  GitBranch,
  Instagram,
  MessageSquare,
  Plus,
  Rocket,
  Send,
  Settings2,
  Tag,
  Trash2,
  Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Badge, Button, Card, Input, Modal, Textarea } from '@/components/ui'
import { cn } from '@/lib/utils'
import { textBytes } from '@/lib/format'

type NodeKind = 'trigger' | 'message' | 'delay' | 'condition' | 'action' | 'end'
type FlowNodeData = {
  title: string
  subtitle: string
  kind: NodeKind
  text?: string
  triggerType?: 'comment' | 'dm_keyword' | 'first_contact'
  keywords?: string[]
  match?: 'contains' | 'exact' | 'starts_with'
  mediaScope?: 'any' | 'specific'
  mode?: 'dm' | 'private_reply' | 'comment_reply'
  buttons?: Array<{ title: string; url?: string }>
  quickReplies?: Array<{ title: string; payload?: string }>
  imageUrl?: string
  amount?: number
  unit?: 'minutes' | 'hours' | 'days'
  action?: string
  tag?: string
  fieldKey?: string
  fieldValue?: string
  field?: string
  operator?: string
  value?: string
}

type FlowNode = Node<FlowNodeData>

const kindStyles: Record<NodeKind, { bg: string; text: string; ring: string; icon: typeof Zap }> = {
  trigger: { bg: 'bg-amber-50', text: 'text-amber-700', ring: 'ring-amber-200', icon: Zap },
  message: { bg: 'bg-brand-50', text: 'text-brand-700', ring: 'ring-brand-200', icon: MessageSquare },
  delay: { bg: 'bg-blue-50', text: 'text-blue-700', ring: 'ring-blue-200', icon: Clock },
  condition: { bg: 'bg-violet-50', text: 'text-violet-700', ring: 'ring-violet-200', icon: GitBranch },
  action: { bg: 'bg-orange-50', text: 'text-orange-700', ring: 'ring-orange-200', icon: Tag },
  end: { bg: 'bg-ink-300/30', text: 'text-ink-600', ring: 'ring-ink-300', icon: Check },
}

function FlowNodeCard({ data, selected }: NodeProps<FlowNode>) {
  const style = kindStyles[data.kind]
  const Icon = style.icon
  return (
    <div
      className={cn(
        'w-[220px] rounded-xl border border-ink-300/80 bg-white p-3 shadow-card transition-all',
        selected ? 'ring-2 ring-brand-600/30' : 'hover:shadow-float',
      )}
    >
      {data.kind !== 'trigger' ? <Handle type="target" position={Position.Left} /> : null}
      <div className="flex items-start gap-2">
        <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg ring-1', style.bg, style.text, style.ring)}>
          <Icon size={15} />
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-semibold leading-tight">{data.title}</p>
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-ink-500">{data.subtitle}</p>
        </div>
      </div>
      {data.kind !== 'end' ? <Handle type="source" position={Position.Right} /> : null}
    </div>
  )
}

const nodeTypes = { flow: FlowNodeCard }

const initialNodes: FlowNode[] = [
  {
    id: 'n_trigger',
    type: 'flow',
    position: { x: 40, y: 170 },
    data: {
      kind: 'trigger',
      triggerType: 'comment',
      keywords: ['link', 'eu quero'],
      match: 'contains',
      mediaScope: 'any',
      title: 'Comentário no Reels',
      subtitle: 'Palavras: link, eu quero',
    },
  },
  {
    id: 'n_message',
    type: 'flow',
    position: { x: 330, y: 170 },
    data: {
      kind: 'message',
      mode: 'private_reply',
      title: 'Enviar DM',
      subtitle: 'Mensagem com botão e link',
      text: 'Oi {{first_name}}! Aqui está o link que você pediu 👇',
      buttons: [{ title: 'Abrir link', url: 'https://exemplo.com/produto' }],
    },
  },
  {
    id: 'n_tag',
    type: 'flow',
    position: { x: 620, y: 80 },
    data: { kind: 'action', action: 'add_tag', title: 'Etiquetar contato', subtitle: 'Tag: lead', tag: 'lead' },
  },
  {
    id: 'n_delay',
    type: 'flow',
    position: { x: 620, y: 260 },
    data: { kind: 'delay', amount: 1, unit: 'days', title: 'Aguardar 1 dia', subtitle: 'Follow-up se não responder' },
  },
  {
    id: 'n_end',
    type: 'flow',
    position: { x: 910, y: 170 },
    data: { kind: 'end', title: 'Fim do fluxo', subtitle: 'Encerra a execução' },
  },
]

const initialEdges: Edge[] = [
  { id: 'e1', source: 'n_trigger', target: 'n_message', animated: true },
  { id: 'e2', source: 'n_message', target: 'n_tag' },
  { id: 'e3', source: 'n_tag', target: 'n_end' },
  { id: 'e4', source: 'n_message', target: 'n_delay' },
  { id: 'e5', source: 'n_delay', target: 'n_end' },
]

const palette: { kind: NodeKind; label: string; icon: typeof Zap }[] = [
  { kind: 'message', label: 'Mensagem', icon: MessageSquare },
  { kind: 'delay', label: 'Espera', icon: Clock },
  { kind: 'condition', label: 'Condição', icon: GitBranch },
  { kind: 'action', label: 'Ação', icon: Tag },
  { kind: 'end', label: 'Fim', icon: Check },
]

function PhonePreview({ text, buttonTitle, imageUrl }: { text: string; buttonTitle?: string; imageUrl?: string }) {
  return (
    <div className="mx-auto w-[260px] rounded-[26px] border-[6px] border-ink-900 bg-white p-2 shadow-float">
      <div className="mx-auto mb-1 h-1 w-12 rounded-full bg-ink-900/20" />
      <div className="flex items-center gap-2 border-b border-ink-300/70 px-1 pb-2">
        <div className="grid h-7 w-7 place-items-center rounded-full bg-brand-600 text-[10px] font-bold text-white">AC</div>
        <div>
          <p className="text-[11px] font-semibold">ana.creator</p>
          <p className="text-[9px] text-ink-400">ativo agora</p>
        </div>
      </div>
      <div className="space-y-2 py-4">
        <div className="max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-bl-sm bg-ink-300/30 px-3 py-2 text-[11px] leading-relaxed">
          {imageUrl ? <img src={imageUrl} alt="" className="mb-1.5 h-24 w-full rounded-lg object-cover" /> : null}
          {text || (imageUrl ? '' : 'Sua mensagem aparecerá aqui.')}
        </div>
        {buttonTitle ? (
          <button className="w-full rounded-lg border border-ink-300 py-1.5 text-[11px] font-medium text-brand-700">
            {buttonTitle}
          </button>
        ) : null}
      </div>
      <div className="rounded-full border border-ink-300 px-3 py-1 text-[10px] text-ink-400">Mensagem…</div>
    </div>
  )
}

export function FlowEditor() {
  const { flowId } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: flow } = useQuery({
    queryKey: ['flow', flowId],
    queryFn: () => api.getFlow(String(flowId)),
    enabled: Boolean(flowId),
  })

  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNode>(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)
  const [selectedId, setSelectedId] = useState<string | null>('n_message')
  const [name, setName] = useState('Link do Reels')
  const [status, setStatus] = useState<'draft' | 'active'>('draft')
  const [flowVersion, setFlowVersion] = useState(1)
  const [saving, setSaving] = useState(false)
  const [testOpen, setTestOpen] = useState(false)
  const [testMessage, setTestMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!flow) return
    setName(flow.name)
    setStatus(flow.status === 'active' ? 'active' : 'draft')
    setFlowVersion(flow.version ?? 1)
    const graph = flow.graph as { nodes?: FlowNode[]; edges?: Edge[] } | undefined
    if (graph?.nodes?.length) {
      setNodes(graph.nodes)
      setEdges(graph.edges ?? [])
      const focus =
        graph.nodes.find((node) => node.data?.kind === 'message')?.id ?? graph.nodes[0]?.id ?? null
      setSelectedId(focus)
    }
  }, [flow, setNodes, setEdges])

  const selected = useMemo(() => nodes.find((node) => node.id === selectedId) ?? null, [nodes, selectedId])
  const messageNode = nodes.find((node) => node.data.kind === 'message')

  const onConnect = useCallback(
    (connection: Connection) => setEdges((current) => addEdge({ ...connection, animated: true }, current)),
    [setEdges],
  )

  function updateSelected(patch: Partial<FlowNodeData>) {
    if (!selectedId) return
    setNodes((current) =>
      current.map((node) => (node.id === selectedId ? { ...node, data: { ...node.data, ...patch } } : node)),
    )
  }

  function addNode(kind: NodeKind) {
    const style = kindStyles[kind]
    const newNode: FlowNode = {
      id: `n_${Date.now()}`,
      type: 'flow',
      position: { x: 380 + Math.random() * 160, y: 360 + Math.random() * 80 },
      data: {
        kind,
        title: kind === 'message' ? 'Nova mensagem' : kind === 'delay' ? 'Aguardar' : kind === 'condition' ? 'Condição' : kind === 'action' ? 'Ação' : 'Fim',
        subtitle: kind === 'message' ? 'Configure o conteúdo' : kind === 'delay' ? 'Defina o tempo' : style.text,
        ...(kind === 'message' ? { mode: 'dm', text: '', buttons: [] } : {}),
        ...(kind === 'delay' ? { amount: 1, unit: 'minutes' } : {}),
        ...(kind === 'condition' ? { field: 'contact.tags', operator: 'exists' } : {}),
        ...(kind === 'action' ? { action: 'add_tag', tag: 'lead' } : {}),
      },
    }
    setNodes((current) => [...current, newNode])
    setSelectedId(newNode.id)
  }

  function removeSelected() {
    if (!selectedId || selected?.data.kind === 'trigger') return
    setNodes((current) => current.filter((node) => node.id !== selectedId))
    setEdges((current) => current.filter((edge) => edge.source !== selectedId && edge.target !== selectedId))
    setSelectedId(null)
  }

  function validate() {
    const errors: string[] = []
    if (!nodes.some((node) => node.data.kind === 'trigger')) errors.push('Adicione um gatilho.')
    if (!nodes.some((node) => node.data.kind === 'end')) errors.push('Adicione um nó de fim.')
    if (messageNode && textBytes(messageNode.data.text ?? '') > 1000) errors.push('A mensagem excede 1000 bytes.')
    if (messageNode && !(messageNode.data.text ?? '').trim()) errors.push('A mensagem está vazia.')
    return errors
  }

  async function save() {
    if (!flowId) return
    setSaving(true)
    try {
      const updated = await api.saveFlow(flowId, { name, graph: { nodes, edges }, version: flowVersion })
      setFlowVersion(updated.version ?? flowVersion + 1)
      void queryClient.invalidateQueries({ queryKey: ['flows'] })
      toast.success('Rascunho salvo.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  async function publish() {
    const errors = validate()
    if (errors.length) {
      toast.error(errors[0])
      return
    }
    if (!flowId) return
    try {
      const result = await api.publishFlow(flowId)
      setStatus('active')
      setFlowVersion(result.flow.version ?? flowVersion + 1)
      void queryClient.invalidateQueries({ queryKey: ['flows'] })
      toast.success(`Automação publicada! Versão ${result.versionNumber}.`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível publicar.')
    }
  }

  async function openTest() {
    setTestOpen(true)
    if (!flowId) return
    try {
      const result = await api.testFlow(flowId, String(messageNode?.data.text ?? '').slice(0, 80))
      const first = result.messages[0]
      setTestMessage(first ? String(first['text'] ?? '') : null)
    } catch {
      setTestMessage(null)
    }
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-ink-300/70 bg-white px-3 py-2">
        <Button variant="ghost" size="icon" onClick={() => navigate('/flows')} aria-label="Voltar">
          <ArrowLeft size={18} />
        </Button>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="min-w-0 flex-1 rounded-lg border border-transparent px-2 py-1 text-sm font-semibold hover:border-ink-300 focus:border-brand-500 focus:outline-none sm:max-w-xs"
          aria-label="Nome do fluxo"
        />
        <Badge tone={status === 'active' ? 'success' : 'neutral'}>{status === 'active' ? 'Ativa' : 'Rascunho'}</Badge>
        <span className="ml-auto hidden items-center gap-1 text-[11px] text-ink-400 sm:flex">
          <Instagram size={13} /> @ana.creator
        </span>
        <Button variant="secondary" size="sm" onClick={openTest}>
          <Send size={14} /> Testar
        </Button>
        <Button variant="secondary" size="sm" onClick={save} disabled={saving}>
          {saving ? 'Salvando…' : 'Salvar'}
        </Button>
        <Button size="sm" onClick={publish}>
          <Rocket size={14} /> Publicar
        </Button>
      </div>

      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-48 shrink-0 border-r border-ink-300/70 bg-white p-3 lg:block">
          <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-ink-400">Adicionar bloco</p>
          <div className="mt-2 space-y-1.5">
            {palette.map((item) => (
              <button
                key={item.kind}
                onClick={() => addNode(item.kind)}
                className="flex w-full items-center gap-2 rounded-lg border border-ink-300/70 px-2.5 py-2 text-left text-xs font-medium text-ink-700 hover:border-brand-300 hover:bg-brand-50/50"
              >
                <item.icon size={15} className="text-brand-600" />
                {item.label}
                <Plus size={13} className="ml-auto text-ink-400" />
              </button>
            ))}
          </div>
          <div className="mt-4 rounded-lg bg-canvas p-2.5 text-[11px] leading-relaxed text-ink-500">
            Arraste os blocos no canvas e conecte pelas bolinhas.
          </div>
        </aside>

        <div className="relative min-w-0 flex-1">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => setSelectedId(node.id)}
            onPaneClick={() => setSelectedId(null)}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Dots} gap={18} size={1.2} color="#cbd5e1" />
            <Controls showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              nodeColor={(node) => {
                const kind = (node.data as FlowNodeData).kind
                return kind === 'message' ? '#0e7c66' : kind === 'trigger' ? '#d97706' : '#94a3b8'
              }}
              className="!bg-white"
            />
          </ReactFlow>
        </div>

        <aside className="hidden w-80 shrink-0 border-l border-ink-300/70 bg-white p-4 xl:block">
          {selected ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">Configurar bloco</p>
                  <h2 className="mt-0.5 text-sm font-semibold">{selected.data.title}</h2>
                </div>
                {selected.data.kind !== 'trigger' ? (
                  <Button variant="ghost" size="icon" onClick={removeSelected} aria-label="Remover bloco">
                    <Trash2 size={15} className="text-red-500" />
                  </Button>
                ) : null}
              </div>

              <div>
                <label className="text-xs font-medium text-ink-600" htmlFor="node-title">
                  Nome do bloco
                </label>
                <Input
                  id="node-title"
                  className="mt-1 h-9 text-xs"
                  value={selected.data.title}
                  onChange={(event) => updateSelected({ title: event.target.value })}
                />
              </div>

              {selected.data.kind === 'trigger' ? (
                <>
                  <div>
                    <label className="text-xs font-medium text-ink-600" htmlFor="trigger-type">
                      Quando disparar
                    </label>
                    <select
                      id="trigger-type"
                      className="mt-1 h-9 w-full rounded-lg border border-ink-300 px-2 text-xs"
                      value={selected.data.triggerType ?? 'comment'}
                      onChange={(event) =>
                        updateSelected({ triggerType: event.target.value as FlowNodeData['triggerType'] })
                      }
                    >
                      <option value="comment">Comentário em publicação</option>
                      <option value="dm_keyword">Palavra-chave na DM</option>
                      <option value="first_contact">Primeiro contato</option>
                    </select>
                  </div>

                  {selected.data.triggerType !== 'first_contact' ? (
                    <div>
                      <label className="text-xs font-medium text-ink-600" htmlFor="trigger-keywords">
                        Palavras-chave
                      </label>
                      <Input
                        id="trigger-keywords"
                        className="mt-1 h-9 text-xs"
                        value={(selected.data.keywords ?? []).join(', ')}
                        onChange={(event) =>
                          updateSelected({
                            keywords: event.target.value
                              .split(',')
                              .map((word) => word.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="link, eu quero"
                      />
                      <p className="mt-1 text-[10px] text-ink-400">Separe por vírgula. Ignora acentos e maiúsculas.</p>
                    </div>
                  ) : null}

                  {selected.data.triggerType === 'comment' ? (
                    <div>
                      <label className="text-xs font-medium text-ink-600" htmlFor="trigger-scope">
                        Publicação
                      </label>
                      <select
                        id="trigger-scope"
                        className="mt-1 h-9 w-full rounded-lg border border-ink-300 px-2 text-xs"
                        value={selected.data.mediaScope ?? 'any'}
                        onChange={(event) => updateSelected({ mediaScope: event.target.value as 'any' | 'specific' })}
                      >
                        <option value="any">Qualquer post ou Reels</option>
                        <option value="specific" disabled>
                          Post específico (em breve)
                        </option>
                      </select>
                    </div>
                  ) : null}
                </>
              ) : null}

              {selected.data.kind === 'message' ? (
                <>
                  <div>
                    <label className="text-xs font-medium text-ink-600" htmlFor="node-text">
                      Mensagem
                    </label>
                    <Textarea
                      id="node-text"
                      className="mt-1 text-xs"
                      rows={5}
                      value={selected.data.text ?? ''}
                      onChange={(event) => updateSelected({ text: event.target.value })}
                    />
                    <p className="mt-1 text-[10px] text-ink-400">{textBytes(selected.data.text ?? '')} / 1000 bytes</p>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-ink-600" htmlFor="node-image">
                      URL da imagem (opcional)
                    </label>
                    <Input
                      id="node-image"
                      className="mt-1 h-9 text-xs"
                      value={selected.data.imageUrl ?? ''}
                      onChange={(event) => updateSelected({ imageUrl: event.target.value })}
                      placeholder="https://cdn.exemplo.com/imagem.jpg"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-ink-600" htmlFor="node-mode">
                      Forma de envio
                    </label>
                    <select
                      id="node-mode"
                      className="mt-1 h-9 w-full rounded-lg border border-ink-300 px-2 text-xs"
                      value={selected.data.mode ?? 'dm'}
                      onChange={(event) => updateSelected({ mode: event.target.value as FlowNodeData['mode'] })}
                    >
                      <option value="dm">Mensagem direta (DM)</option>
                      <option value="private_reply">Private reply (resposta a comentário)</option>
                      <option value="comment_reply">Resposta pública no comentário</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-ink-600" htmlFor="node-button">
                      Texto do botão
                    </label>
                    <Input
                      id="node-button"
                      className="mt-1 h-9 text-xs"
                      value={selected.data.buttons?.[0]?.title ?? ''}
                      onChange={(event) =>
                        updateSelected({
                          buttons: [{ title: event.target.value, url: selected.data.buttons?.[0]?.url ?? '' }],
                        })
                      }
                      placeholder="Ex.: Abrir link"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-ink-600" htmlFor="node-url">
                      URL do botão
                    </label>
                    <Input
                      id="node-url"
                      className="mt-1 h-9 text-xs"
                      value={selected.data.buttons?.[0]?.url ?? ''}
                      onChange={(event) =>
                        updateSelected({
                          buttons: [
                            { title: selected.data.buttons?.[0]?.title ?? 'Abrir link', url: event.target.value },
                          ],
                        })
                      }
                      placeholder="https://"
                    />
                  </div>
                  <div className="rounded-lg bg-canvas p-3">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-ink-400">Prévia</p>
                    <PhonePreview
                      text={selected.data.text ?? ''}
                      buttonTitle={selected.data.buttons?.[0]?.title}
                      imageUrl={selected.data.imageUrl}
                    />
                  </div>
                </>
              ) : null}

              {selected.data.kind === 'delay' ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-medium text-ink-600" htmlFor="delay-amount">
                      Tempo
                    </label>
                    <Input
                      id="delay-amount"
                      className="mt-1 h-9 text-xs"
                      type="number"
                      min={1}
                      value={selected.data.amount ?? 1}
                      onChange={(event) => updateSelected({ amount: Number(event.target.value) })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-ink-600" htmlFor="delay-unit">
                      Unidade
                    </label>
                    <select
                      id="delay-unit"
                      className="mt-1 h-9 w-full rounded-lg border border-ink-300 px-2 text-xs"
                      value={selected.data.unit ?? 'minutes'}
                      onChange={(event) => updateSelected({ unit: event.target.value as FlowNodeData['unit'] })}
                    >
                      <option value="minutes">minutos</option>
                      <option value="hours">horas</option>
                      <option value="days">dias</option>
                    </select>
                  </div>
                </div>
              ) : null}

              {selected.data.kind === 'condition' ? (
                <>
                  <div>
                    <label className="text-xs font-medium text-ink-600" htmlFor="condition-field">
                      Campo
                    </label>
                    <select
                      id="condition-field"
                      className="mt-1 h-9 w-full rounded-lg border border-ink-300 px-2 text-xs"
                      value={selected.data.field ?? 'contact.tags'}
                      onChange={(event) => updateSelected({ field: event.target.value })}
                    >
                      <option value="contact.tags">Etiquetas do contato</option>
                      <option value="contact.fields.email">E-mail</option>
                      <option value="contact.fields.phone">Telefone</option>
                      <option value="contact.source">Origem</option>
                      <option value="message.text">Texto da mensagem</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-ink-600" htmlFor="condition-operator">
                      Operador
                    </label>
                    <select
                      id="condition-operator"
                      className="mt-1 h-9 w-full rounded-lg border border-ink-300 px-2 text-xs"
                      value={selected.data.operator ?? 'exists'}
                      onChange={(event) => updateSelected({ operator: event.target.value })}
                    >
                      <option value="exists">existe</option>
                      <option value="not_exists">não existe</option>
                      <option value="eq">é igual a</option>
                      <option value="neq">é diferente de</option>
                      <option value="contains">contém</option>
                      <option value="not_contains">não contém</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-ink-600" htmlFor="condition-value">
                      Valor
                    </label>
                    <Input
                      id="condition-value"
                      className="mt-1 h-9 text-xs"
                      value={selected.data.value ?? ''}
                      onChange={(event) => updateSelected({ value: event.target.value })}
                      placeholder="lead"
                    />
                    <p className="mt-1 text-[10px] text-ink-400">
                      A primeira conexão de saída é o caminho verdadeiro; a segunda, o falso.
                    </p>
                  </div>
                </>
              ) : null}

              {selected.data.kind === 'action' ? (
                <>
                  <div>
                    <label className="text-xs font-medium text-ink-600" htmlFor="node-action">
                      Ação
                    </label>
                    <select
                      id="node-action"
                      className="mt-1 h-9 w-full rounded-lg border border-ink-300 px-2 text-xs"
                      value={selected.data.action ?? 'add_tag'}
                      onChange={(event) => updateSelected({ action: event.target.value })}
                    >
                      <option value="add_tag">Adicionar etiqueta</option>
                      <option value="remove_tag">Remover etiqueta</option>
                      <option value="set_field">Salvar campo</option>
                      <option value="pause_automation">Pausar automação</option>
                    </select>
                  </div>
                  {selected.data.action === 'set_field' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs font-medium text-ink-600" htmlFor="field-key">
                          Campo
                        </label>
                        <Input
                          id="field-key"
                          className="mt-1 h-9 text-xs"
                          value={selected.data.fieldKey ?? ''}
                          onChange={(event) => updateSelected({ fieldKey: event.target.value })}
                          placeholder="email"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-ink-600" htmlFor="field-value">
                          Valor
                        </label>
                        <Input
                          id="field-value"
                          className="mt-1 h-9 text-xs"
                          value={selected.data.fieldValue ?? ''}
                          onChange={(event) => updateSelected({ fieldValue: event.target.value })}
                          placeholder="{{last_message}}"
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="text-xs font-medium text-ink-600" htmlFor="node-tag">
                        Etiqueta
                      </label>
                      <Input
                        id="node-tag"
                        className="mt-1 h-9 text-xs"
                        value={selected.data.tag ?? ''}
                        onChange={(event) => updateSelected({ tag: event.target.value })}
                        placeholder="lead"
                      />
                    </div>
                  )}
                </>
              ) : null}

              <div className="rounded-lg border border-ink-300/70 p-2.5 text-[11px] leading-relaxed text-ink-500">
                <Settings2 size={13} className="mb-1 text-ink-400" />
                Variáveis disponíveis: <code>{'{{first_name}}'}</code>, <code>{'{{username}}'}</code> e campos
                personalizados.
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Settings2 size={22} className="text-ink-300" />
              <p className="mt-2 text-sm font-medium">Selecione um bloco</p>
              <p className="mt-1 text-xs text-ink-500">Clique em um nó do canvas para editar as configurações.</p>
            </div>
          )}
        </aside>
      </div>

      <div className="flex items-center gap-3 border-t border-ink-300/70 bg-white px-4 py-2 text-[11px] text-ink-500">
        <span className="flex items-center gap-1 text-emerald-600">
          <Check size={13} /> Conexão válida
        </span>
        <span>{nodes.length} blocos</span>
        <span className="hidden sm:inline">Zoom e minimapa ativos</span>
        <span className="ml-auto hidden sm:inline">Editado agora</span>
      </div>

      <Modal
        open={testOpen}
        onClose={() => setTestOpen(false)}
        title="Testar automação"
        description="Simulação sem enviar mensagens reais."
        width="max-w-md"
      >
        <PhonePreview text={testMessage ?? messageNode?.data.text ?? ''} buttonTitle={messageNode?.data.buttons?.[0]?.title} />
        <Card className="mt-4 border-dashed p-3 text-xs text-ink-500">
          No ambiente real, o DirectFlow envia a mensagem para a sua conta de teste e mostra o resultado do webhook.
        </Card>
      </Modal>
    </div>
  )
}
