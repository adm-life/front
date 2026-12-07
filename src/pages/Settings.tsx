import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { NavLink, useLocation } from 'react-router-dom'
import {
  Building2,
  CreditCard,
  Instagram,
  Plug,
  ShieldCheck,
  Tags,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/stores/auth'
import { api } from '@/lib/api'
import { Badge, Button, Card, Field, Input, PageHeader, Progress, Select, Switch } from '@/components/ui'
import { cn } from '@/lib/utils'

const tabs = [
  { path: '/settings', label: 'Perfil', icon: UserRound, end: true },
  { path: '/settings/workspace', label: 'Workspace', icon: Building2 },
  { path: '/settings/team', label: 'Equipe', icon: Users },
  { path: '/settings/instagram', label: 'Instagram', icon: Instagram },
  { path: '/settings/tags', label: 'Tags e campos', icon: Tags },
  { path: '/settings/integrations', label: 'Integrações', icon: Plug },
  { path: '/settings/billing', label: 'Plano e cobrança', icon: CreditCard },
]

function Panel({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold">{title}</h2>
      {description ? <p className="mt-0.5 text-xs text-ink-500">{description}</p> : null}
      <div className="mt-4 space-y-4">{children}</div>
    </Card>
  )
}

export function Settings() {
  const location = useLocation()
  const user = useAuth((state) => state.user)
  const workspace = useAuth((state) => state.workspace)
  const [quietHours, setQuietHours] = useState(true)
  const [autoAssign, setAutoAssign] = useState(false)
  const [newTag, setNewTag] = useState('')
  const queryClient = useQueryClient()
  const { data: tags = [] } = useQuery({ queryKey: ['tags'], queryFn: api.listTags })

  const createTag = useMutation({
    mutationFn: (name: string) => api.createTag(name),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tags'] })
      setNewTag('')
      toast.success('Etiqueta criada.')
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const deleteTag = useMutation({
    mutationFn: (tagId: string) => api.deleteTag(tagId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tags'] })
      toast.success('Etiqueta removida.')
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const activeTab = tabs.find((tab) => tab.path === location.pathname) ?? tabs[0]

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 lg:p-6">
      <PageHeader title="Configurações" description="Conta, workspace, conexão e cobrança." />

      <div className="flex gap-1 overflow-x-auto rounded-xl border border-ink-300/70 bg-white p-1.5 shadow-card">
        {tabs.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end={tab.end}
            className={({ isActive }) =>
              cn(
                'flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors',
                isActive ? 'bg-brand-600 text-white' : 'text-ink-600 hover:bg-canvas',
              )
            }
          >
            <tab.icon size={14} /> {tab.label}
          </NavLink>
        ))}
      </div>

      {activeTab.path === '/settings' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Seu perfil" description="Como você aparece para a equipe.">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nome">
                <Input defaultValue={user?.name ?? 'Ana Creator'} />
              </Field>
              <Field label="E-mail">
                <Input defaultValue={user?.email ?? 'ana@directflow.app'} type="email" />
              </Field>
            </div>
            <Field label="Fuso horário" hint="Usado em métricas e agendamentos.">
              <Select defaultValue="America/Sao_Paulo">
                <option value="America/Sao_Paulo">América/São Paulo (GMT-3)</option>
                <option value="America/Manaus">América/Manaus (GMT-4)</option>
                <option value="Europe/Lisbon">Europa/Lisboa</option>
              </Select>
            </Field>
            <Button onClick={() => toast.success('Perfil salvo.')}>Salvar perfil</Button>
          </Panel>

          <Panel title="Segurança" description="Sessões e proteção da conta.">
            <div className="flex items-center justify-between rounded-lg bg-canvas p-3">
              <div>
                <p className="text-sm font-medium">Autenticação em dois fatores</p>
                <p className="text-xs text-ink-500">Recomendado para owner e admin.</p>
              </div>
              <Switch checked={false} onChange={() => toast.info('2FA estará disponível em breve.')} label="2FA" />
            </div>
            <div className="flex items-center justify-between rounded-lg bg-canvas p-3">
              <div>
                <p className="text-sm font-medium">Sessões ativas</p>
                <p className="text-xs text-ink-500">Este navegador · São Paulo</p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => toast.success('Outras sessões encerradas.')}>
                Encerrar outras
              </Button>
            </div>
          </Panel>
        </div>
      ) : null}

      {activeTab.path === '/settings/workspace' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Dados do workspace">
            <Field label="Nome">
              <Input defaultValue={workspace?.name ?? 'Ana Creator'} />
            </Field>
            <Field label="Identificador (slug)" hint="Usado em links públicos.">
              <Input defaultValue="ana-creator" />
            </Field>
            <Button onClick={() => toast.success('Workspace atualizado.')}>Salvar</Button>
          </Panel>
          <Panel title="Automação e horários" description="Regras aplicadas a todos os fluxos.">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Horário de silêncio</p>
                <p className="text-xs text-ink-500">Não enviar mensagens automáticas entre 22h e 8h.</p>
              </div>
              <Switch checked={quietHours} onChange={setQuietHours} label="Horário de silêncio" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Início">
                <Input type="time" defaultValue="22:00" disabled={!quietHours} />
              </Field>
              <Field label="Fim">
                <Input type="time" defaultValue="08:00" disabled={!quietHours} />
              </Field>
            </div>
            <Field label="Palavras de opt-out" hint="Separe por vírgula.">
              <Input defaultValue="sair, parar, cancelar, stop" />
            </Field>
            <Button onClick={() => toast.success('Preferências salvas.')}>Salvar preferências</Button>
          </Panel>
        </div>
      ) : null}

      {activeTab.path === '/settings/team' ? (
        <Panel title="Equipe" description="Quem pode acessar este workspace.">
          <div className="flex items-center justify-between rounded-lg border border-ink-300/70 p-3">
            <div className="flex items-center gap-3">
              <div className="grid h-9 w-9 place-items-center rounded-full bg-brand-600 text-xs font-semibold text-white">
                {user?.name?.slice(0, 2).toUpperCase() ?? 'AN'}
              </div>
              <div>
                <p className="text-sm font-medium">{user?.name ?? 'Ana Creator'}</p>
                <p className="text-xs text-ink-500">{user?.email}</p>
              </div>
            </div>
            <Badge tone="brand">Owner</Badge>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-dashed border-ink-300 p-3">
            <p className="text-sm text-ink-500">Convide um agente ou administrador.</p>
            <Button size="sm" onClick={() => toast.info('Convites chegam na Fase 1 da API.')}>
              Convidar
            </Button>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Atribuição automática</p>
              <p className="text-xs text-ink-500">Distribui novas conversas entre agentes online.</p>
            </div>
            <Switch checked={autoAssign} onChange={setAutoAssign} label="Atribuição automática" />
          </div>
        </Panel>
      ) : null}

      {activeTab.path === '/settings/instagram' ? (
        <div className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
          <Panel title="Conta conectada" description="Conexão oficial pela API da Meta.">
            <div className="flex items-center gap-3 rounded-lg border border-ink-300/70 p-3">
              <div className="grid h-11 w-11 place-items-center rounded-full bg-brand-600 font-semibold text-white">AC</div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">Ana Creator</p>
                <p className="text-xs text-ink-500">@ana.creator · 48,2 mil seguidores</p>
              </div>
              <Badge tone="success">Conectada</Badge>
            </div>
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              {[
                ['Token', 'SUAT · sem expiração'],
                ['Webhooks', 'comments, messages, postbacks'],
                ['Último evento', 'há 2 minutos'],
                ['Permissões', '3 de 3'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-canvas p-2.5">
                  <p className="text-ink-500">{label}</p>
                  <p className="mt-0.5 font-medium">{value}</p>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => toast.success('Diagnóstico concluído: tudo certo.')}>
                <ShieldCheck size={15} /> Rodar diagnóstico
              </Button>
              <Button variant="ghost" onClick={() => toast.info('Desconexão disponível na API.')}>
                Desconectar
              </Button>
            </div>
          </Panel>
          <Panel title="Pré-requisitos" description="Checklist para receber eventos.">
            {[
              ['Conta profissional', true],
              ['Conta pública', true],
              ['Permissão de mensagens', true],
              ['Permissão de comentários', true],
              ['App em modo Live', true],
              ['App Review (produção)', false],
            ].map(([label, done]) => (
              <div key={String(label)} className="flex items-center justify-between text-sm">
                <span className="text-ink-600">{label}</span>
                {done ? <Badge tone="success">OK</Badge> : <Badge tone="warning">Pendente</Badge>}
              </div>
            ))}
          </Panel>
        </div>
      ) : null}

      {activeTab.path === '/settings/tags' ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Etiquetas" description="Organize contatos e conversas.">
            {tags.map((tag) => (
              <div key={tag.tagId} className="flex items-center justify-between rounded-lg border border-ink-300/70 px-3 py-2">
                <span className="flex items-center gap-2 text-sm">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tag.color }} /> {tag.name}
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-xs text-ink-400">{tag.count} contatos</span>
                  <button
                    className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"
                    onClick={() => deleteTag.mutate(tag.tagId)}
                    aria-label={`Excluir ${tag.name}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </span>
              </div>
            ))}
            <div className="flex gap-2">
              <Input
                value={newTag}
                onChange={(event) => setNewTag(event.target.value)}
                placeholder="Nova etiqueta"
                className="h-9 text-xs"
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && newTag.trim()) createTag.mutate(newTag.trim())
                }}
              />
              <Button
                size="sm"
                disabled={!newTag.trim() || createTag.isPending}
                onClick={() => createTag.mutate(newTag.trim())}
              >
                Adicionar
              </Button>
            </div>
          </Panel>
          <Panel title="Campos personalizados" description="Dados extras coletados nas conversas.">
            {[
              ['email', 'texto'],
              ['phone', 'texto'],
              ['city', 'texto'],
              ['lead_score', 'número'],
            ].map(([key, type]) => (
              <div key={key} className="flex items-center justify-between rounded-lg border border-ink-300/70 px-3 py-2">
                <span className="text-sm">{key}</span>
                <Badge tone="neutral">{type}</Badge>
              </div>
            ))}
            <Button variant="secondary" onClick={() => toast.info('Novo campo disponível na Fase 3.')}>
              Novo campo
            </Button>
          </Panel>
        </div>
      ) : null}

      {activeTab.path === '/settings/integrations' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ['Webhook de saída', 'Envie eventos para o seu CRM ou automação.', 'Ativo'],
            ['Google Sheets', 'Salve leads em uma planilha automaticamente.', 'Conectar'],
            ['Zapier / Make', 'Integre com milhares de apps.', 'Conectar'],
            ['Assistente de IA', 'Responda dúvidas com a sua base de conhecimento.', 'Em breve'],
          ].map(([title, text, status]) => (
            <Card key={title} className="flex flex-col p-5">
              <div className="flex items-center justify-between">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-50 text-brand-700">
                  <Plug size={18} />
                </span>
                <Badge tone={status === 'Ativo' ? 'success' : status === 'Em breve' ? 'neutral' : 'warning'}>{status}</Badge>
              </div>
              <h3 className="mt-3 text-sm font-semibold">{title}</h3>
              <p className="mt-1 flex-1 text-xs text-ink-500">{text}</p>
              <Button variant="secondary" size="sm" className="mt-3" onClick={() => toast.info('Disponível na fase de integrações.')}>
                Configurar
              </Button>
            </Card>
          ))}
        </div>
      ) : null}

      {activeTab.path === '/settings/billing' ? (
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-ink-400">Plano atual</p>
                <h2 className="mt-1 text-xl font-semibold">{workspace?.plan ?? 'Pro'}</h2>
                <p className="text-xs text-ink-500">Renova em 03/01/2027 · R$ 69/mês</p>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => toast.info('Portal do cliente Stripe na fase de billing.')}>
                  Gerenciar assinatura
                </Button>
                <Button onClick={() => toast.success('Compare os planos abaixo.')}>Fazer upgrade</Button>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-ink-500">Mensagens automatizadas</span>
                <span className="font-medium">16.000 / 20.000</span>
              </div>
              <Progress value={80} tone="warning" />
              <p className="text-[11px] text-ink-400">Ao atingir o limite, as automações pausam — a inbox continua funcionando.</p>
            </div>
          </Card>

          <div className="grid gap-3 md:grid-cols-3">
            {[
              ['Free', 'R$ 0', ['1 conta IG', '500 contatos', '1.000 mensagens/mês']],
              ['Pro', 'R$ 69', ['3 contas IG', '5.000 contatos', '20.000 mensagens/mês']],
              ['Business', 'R$ 197', ['10 contas IG', '25.000 contatos', '100.000 mensagens/mês']],
            ].map(([name, price, items]) => (
              <Card
                key={String(name)}
                className={cn('p-5', name === 'Pro' ? 'border-brand-600 ring-2 ring-brand-600/10' : '')}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">{name}</h3>
                  {name === 'Pro' ? <Badge tone="brand">Atual</Badge> : null}
                </div>
                <p className="mt-2 text-2xl font-semibold">
                  {price}
                  <span className="text-xs font-normal text-ink-500">/mês</span>
                </p>
                <ul className="mt-3 space-y-1.5 text-xs text-ink-600">
                  {(items as string[]).map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
                <Button variant={name === 'Pro' ? 'secondary' : 'primary'} size="sm" className="mt-4 w-full">
                  {name === 'Pro' ? 'Plano atual' : 'Escolher'}
                </Button>
              </Card>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
