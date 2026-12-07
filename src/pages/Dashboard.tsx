import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpRight,
  CheckCircle2,
  Circle,
  ExternalLink,
  MessageSquare,
  Plus,
  Radar,
  Workflow,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '@/lib/api'
import { useAuth } from '@/stores/auth'
import { Badge, Button, Card, EmptyState, PageHeader, Skeleton, StatCard } from '@/components/ui'
import { formatCompact, timeAgo } from '@/lib/format'

const statusTone = { active: 'success', paused: 'warning', draft: 'neutral' } as const
const statusLabel = { active: 'Ativa', paused: 'Pausada', draft: 'Rascunho' } as const

export function Dashboard() {
  const navigate = useNavigate()
  const user = useAuth((state) => state.user)
  const workspace = useAuth((state) => state.workspace)
  const onboardingDone = useAuth((state) => state.onboardingDone)
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard })

  const firstName = user?.name?.split(' ')[0] ?? 'Ana'

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 lg:p-6">
      <PageHeader
        title={`Olá, ${firstName}`}
        description={`Aqui está o resumo do ${workspace?.name ?? 'seu workspace'} nos últimos 14 dias.`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/inbox')}>
              <MessageSquare size={16} /> Abrir inbox
            </Button>
            <Button onClick={() => navigate('/flows')}>
              <Plus size={16} /> Nova automação
            </Button>
          </>
        }
      />

      {!onboardingDone ? (
        <Card className="flex flex-col gap-3 border-brand-200 bg-brand-50/70 p-4 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-start gap-3">
            <Radar size={20} className="mt-0.5 text-brand-700" />
            <div>
              <p className="text-sm font-medium text-brand-900">Finalize a configuração do seu workspace</p>
              <p className="text-xs text-brand-800/80">Conecte o Instagram, escolha um template e publique a primeira automação.</p>
            </div>
          </div>
          <Button size="sm" onClick={() => navigate('/onboarding')}>
            Continuar configuração
          </Button>
        </Card>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading || !data
          ? Array.from({ length: 4 }).map((_, index) => (
              <Card key={index} className="p-4">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="mt-3 h-7 w-20" />
              </Card>
            ))
          : data.kpis.map((kpi) => (
              <StatCard key={kpi.label} label={kpi.label} value={kpi.value} change={kpi.change} suffix={kpi.suffix} />
            ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Movimento da conta</h2>
              <p className="text-xs text-ink-500">Contatos e cliques por dia</p>
            </div>
            <div className="flex gap-1 rounded-lg bg-canvas p-1 text-xs">
              {['7 dias', '14 dias', '30 dias'].map((label, index) => (
                <button
                  key={label}
                  className={`rounded-md px-2.5 py-1 ${index === 1 ? 'bg-white font-medium shadow-sm' : 'text-ink-500'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 h-[280px]">
            {isLoading || !data ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="contacts" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0e7c66" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#0e7c66" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="clicks" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ff6b57" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#ff6b57" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 10,
                      border: '1px solid #e2e8f0',
                      fontSize: 12,
                      boxShadow: '0 8px 24px -12px rgba(15,23,42,.2)',
                    }}
                  />
                  <Area type="monotone" dataKey="contatos" name="Contatos" stroke="#0e7c66" strokeWidth={2} fill="url(#contacts)" />
                  <Area type="monotone" dataKey="cliques" name="Cliques" stroke="#ff6b57" strokeWidth={2} fill="url(#clicks)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Precisa de atenção</h2>
              <Badge tone="warning">2 itens</Badge>
            </div>
            <div className="mt-3 space-y-3">
              {isLoading || !data
                ? Array.from({ length: 2 }).map((_, index) => <Skeleton key={index} className="h-16 w-full" />)
                : data.alerts.map((alert) => (
                    <div key={alert.id} className="rounded-lg border border-ink-300/70 p-3">
                      <div className="flex items-start gap-2">
                        <span
                          className={`mt-1 h-2 w-2 shrink-0 rounded-full ${alert.tone === 'warning' ? 'bg-amber-500' : 'bg-blue-500'}`}
                        />
                        <div>
                          <p className="text-sm font-medium">{alert.title}</p>
                          <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{alert.description}</p>
                        </div>
                      </div>
                    </div>
                  ))}
            </div>
            <Button variant="link" size="sm" className="mt-2 px-0" onClick={() => navigate('/settings/billing')}>
              Revisar agora <ArrowUpRight size={14} />
            </Button>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-semibold">Checklist do workspace</h2>
            <div className="mt-3 space-y-2 text-sm">
              {[
                ['Conta conectada', true],
                ['Primeira automação publicada', true],
                ['Equipe convidada', false],
                ['Plano revisado', false],
              ].map(([label, done]) => (
                <div key={String(label)} className="flex items-center gap-2">
                  {done ? <CheckCircle2 size={16} className="text-brand-600" /> : <Circle size={16} className="text-ink-300" />}
                  <span className={done ? 'text-ink-600' : 'text-ink-400'}>{label}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Card>
        <div className="flex items-center justify-between border-b border-ink-300/70 p-5">
          <div>
            <h2 className="text-base font-semibold">Automações com melhor desempenho</h2>
            <p className="text-xs text-ink-500">Execuções nos últimos 30 dias</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate('/flows')}>
            Ver todas <ArrowUpRight size={14} />
          </Button>
        </div>

        {isLoading || !data ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : data.topFlows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<Workflow size={24} />}
              title="Nenhuma automação ainda"
              description="Crie sua primeira automação e acompanhe o desempenho por aqui."
              action={<Button onClick={() => navigate('/flows')}>Criar automação</Button>}
            />
          </div>
        ) : (
          <div className="divide-y divide-ink-300/60">
            {data.topFlows.map((flow) => (
              <button
                key={flow.id}
                onClick={() => navigate(`/flows/${flow.id}`)}
                className="flex w-full items-center gap-4 px-5 py-3.5 text-left hover:bg-canvas"
              >
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-700">
                  <Workflow size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{flow.name}</span>
                    <Badge tone={statusTone[flow.status]}>{statusLabel[flow.status]}</Badge>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-ink-500">{flow.trigger}</span>
                </span>
                <span className="hidden text-right sm:block">
                  <span className="block text-sm font-medium tabular-nums">{formatCompact(flow.runs)}</span>
                  <span className="text-[11px] text-ink-400">execuções</span>
                </span>
                <span className="hidden text-right md:block">
                  <span className="block text-sm font-medium tabular-nums">{formatCompact(flow.clicks)}</span>
                  <span className="text-[11px] text-ink-400">cliques</span>
                </span>
                <span className="hidden w-24 text-right text-[11px] text-ink-400 lg:block">{timeAgo(flow.updatedAt)}</span>
                <ExternalLink size={15} className="text-ink-400" />
              </button>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
