import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCheck,
  Clock,
  MoreHorizontal,
  Paperclip,
  Search,
  Send,
  Smile,
  Tag,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { Avatar, Badge, Button, EmptyState, Input } from '@/components/ui'
import { cn } from '@/lib/utils'
import { timeAgo } from '@/lib/format'

const filters = ['Todas', 'Não atribuídas', 'Minhas', 'Arquivadas']

export function Inbox() {
  const { conversationId } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState('Todas')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  const { data = [], isLoading } = useQuery({ queryKey: ['conversations'], queryFn: api.listConversations })

  const active = data.find((conversation) => conversation.id === conversationId) ?? data[0] ?? null

  const { data: remoteMessages } = useQuery({
    queryKey: ['messages', active?.id],
    queryFn: () => api.getMessages(String(active?.id)),
    enabled: Boolean(active?.id),
    refetchInterval: 5_000,
  })
  const messages = remoteMessages ?? active?.messages ?? []

  useEffect(() => {
    if (!conversationId && data[0]) navigate(`/inbox/${data[0].id}`, { replace: true })
  }, [conversationId, data, navigate])

  useEffect(() => {
    if (!active) return
    void api.markRead(active.id)
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [active?.id, messages.length, active])

  const send = useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) => api.sendMessage(id, text),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['messages', active?.id] })
      void queryClient.invalidateQueries({ queryKey: ['conversations'] })
      setDraft('')
      toast.success('Mensagem enviada.')
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const filtered = data.filter((conversation) => {
    const matchesQuery = `${conversation.name} ${conversation.username} ${conversation.preview}`
      .toLowerCase()
      .includes(query.toLowerCase())
    if (filter === 'Arquivadas') return false
    return matchesQuery
  })

  function submit() {
    if (!active || !draft.trim()) return
    if (!active.windowOpen) {
      toast.error('A janela de 24h está fechada. Use uma etiqueta de atendimento humano.')
      return
    }
    send.mutate({ id: active.id, text: draft.trim() })
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col">
      <div className="flex items-center justify-between border-b border-ink-300/70 bg-white px-4 py-2.5">
        <div>
          <h1 className="text-sm font-semibold">Caixa de entrada</h1>
          <p className="text-[11px] text-ink-500">2 conversas não lidas · janela de 24h</p>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge tone="success">Webhooks ok</Badge>
          <Button variant="ghost" size="icon" aria-label="Mais opções">
            <MoreHorizontal size={17} />
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-full flex-col border-r border-ink-300/70 bg-white sm:w-80 lg:w-96">
          <div className="space-y-2 border-b border-ink-300/70 p-3">
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-2.5 text-ink-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar conversa…"
                className="h-9 pl-8 text-xs"
                aria-label="Buscar conversa"
              />
            </div>
            <div className="flex gap-1 overflow-x-auto text-[11px]">
              {filters.map((item) => (
                <button
                  key={item}
                  onClick={() => setFilter(item)}
                  className={cn(
                    'shrink-0 rounded-full px-2.5 py-1 font-medium',
                    filter === item ? 'bg-brand-600 text-white' : 'bg-canvas text-ink-500 hover:text-ink-900',
                  )}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
            {isLoading ? (
              <div className="space-y-2 p-3">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div key={index} className="h-16 animate-pulse rounded-lg bg-ink-300/20" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={<Search size={22} />}
                  title="Nada por aqui"
                  description="Nenhuma conversa corresponde à busca."
                />
              </div>
            ) : (
              filtered.map((conversation) => (
                <button
                  key={conversation.id}
                  onClick={() => navigate(`/inbox/${conversation.id}`)}
                  className={cn(
                    'flex w-full items-start gap-3 border-b border-ink-300/50 px-3 py-3 text-left transition-colors',
                    active?.id === conversation.id ? 'bg-brand-50/70' : 'hover:bg-canvas',
                  )}
                >
                  <Avatar name={conversation.name} color={conversation.avatarColor} size={38} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{conversation.name}</span>
                      <span className="shrink-0 text-[10px] text-ink-400">{timeAgo(conversation.updatedAt)}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-ink-500">{conversation.preview}</span>
                    <span className="mt-1 flex items-center gap-1">
                      {conversation.tags.map((tag) => (
                        <Badge key={tag} tone="neutral" className="text-[9px]">
                          {tag}
                        </Badge>
                      ))}
                      {conversation.unread > 0 ? (
                        <span className="ml-auto grid h-4 min-w-4 place-items-center rounded-full bg-brand-600 px-1 text-[9px] font-semibold text-white">
                          {conversation.unread}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </button>
              ))
            )}
          </div>
        </aside>

        <section className="hidden min-w-0 flex-1 flex-col lg:flex">
          {active ? (
            <>
              <div className="flex items-center gap-3 border-b border-ink-300/70 bg-white px-4 py-2.5">
                <button className="sm:hidden" onClick={() => navigate('/inbox')} aria-label="Voltar">
                  <ArrowLeft size={18} />
                </button>
                <Avatar name={active.name} color={active.avatarColor} size={34} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{active.name}</p>
                  <p className="truncate text-[11px] text-ink-500">@{active.username}</p>
                </div>
                <div className="ml-auto flex items-center gap-2">
                  <Badge tone={active.windowOpen ? 'success' : 'danger'}>
                    <Clock size={11} /> {active.windowOpen ? '24h aberta' : 'janela fechada'}
                  </Badge>
                  <Button variant="secondary" size="sm">
                    <UserRound size={14} /> Assumir
                  </Button>
                </div>
              </div>

              <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-canvas p-4 scrollbar-thin">
                <div className="mx-auto w-fit rounded-full bg-white px-3 py-1 text-[10px] text-ink-400 shadow-sm">Hoje</div>
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={cn('flex', message.author === 'contact' ? 'justify-start' : 'justify-end')}
                  >
                    <div
                      className={cn(
                        'max-w-[75%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm',
                        message.author === 'contact'
                          ? 'rounded-bl-sm bg-white text-ink-800'
                          : message.author === 'bot'
                            ? 'rounded-br-sm bg-brand-100 text-brand-900'
                            : 'rounded-br-sm bg-brand-600 text-white',
                      )}
                    >
                      {message.author === 'bot' ? (
                        <p className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-brand-700/70">Automação</p>
                      ) : null}
                      <p className="whitespace-pre-wrap">{message.text}</p>
                      <p
                        className={cn(
                          'mt-1 flex items-center justify-end gap-1 text-[9px]',
                          message.author === 'contact' ? 'text-ink-400' : 'text-white/60',
                        )}
                      >
                        {new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(message.at))}
                        {message.author !== 'contact' ? <CheckCheck size={11} /> : null}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-ink-300/70 bg-white p-3">
                <div className="flex items-end gap-2 rounded-xl border border-ink-300 p-2 focus-within:border-brand-500">
                  <Button variant="ghost" size="icon" aria-label="Anexar">
                    <Paperclip size={17} />
                  </Button>
                  <textarea
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault()
                        submit()
                      }
                    }}
                    rows={1}
                    placeholder={active.windowOpen ? 'Escreva uma mensagem…' : 'Janela fechada — use atendimento humano'}
                    className="max-h-28 min-h-9 flex-1 resize-none border-0 bg-transparent py-1.5 text-sm outline-none placeholder:text-ink-400"
                    aria-label="Mensagem"
                  />
                  <Button variant="ghost" size="icon" aria-label="Emoji">
                    <Smile size={17} />
                  </Button>
                  <Button size="icon" onClick={submit} disabled={!draft.trim() || send.isPending} aria-label="Enviar">
                    <Send size={16} />
                  </Button>
                </div>
                <p className="mt-1.5 px-1 text-[10px] text-ink-400">
                  Enter envia · Shift+Enter quebra linha · respostas respeitam a janela de 24h da Meta.
                </p>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-6">
              <EmptyState
                icon={<Send size={24} />}
                title="Selecione uma conversa"
                description="Escolha uma conversa na lista para ver o histórico e responder."
              />
            </div>
          )}
        </section>

        <aside className="hidden w-72 shrink-0 border-l border-ink-300/70 bg-white p-4 xl:block">
          {active ? (
            <div className="space-y-4">
              <div className="text-center">
                <Avatar name={active.name} color={active.avatarColor} size={56} className="mx-auto" />
                <p className="mt-2 text-sm font-semibold">{active.name}</p>
                <p className="text-xs text-ink-500">@{active.username}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">Etiquetas</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {active.tags.map((tag) => (
                    <Badge key={tag} tone="brand">
                      {tag}
                    </Badge>
                  ))}
                  <button className="inline-flex items-center gap-1 rounded-full border border-dashed border-ink-300 px-2 py-0.5 text-[11px] text-ink-500">
                    <Tag size={10} /> adicionar
                  </button>
                </div>
              </div>
              <div className="space-y-2 rounded-lg bg-canvas p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-ink-500">Origem</span>
                  <span className="font-medium">Comentário</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-500">Primeiro contato</span>
                  <span className="font-medium">há 2 dias</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-500">Execuções</span>
                  <span className="font-medium">3</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-500">Opt-out</span>
                  <span className="font-medium text-emerald-600">não</span>
                </div>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">Nota interna</p>
                <textarea
                  rows={3}
                  placeholder="Visível apenas para a equipe…"
                  className="mt-1.5 w-full rounded-lg border border-ink-300 p-2 text-xs outline-none focus:border-brand-500"
                />
              </div>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  )
}
