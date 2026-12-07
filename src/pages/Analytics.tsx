import { useQuery } from '@tanstack/react-query'
import { Download, TrendingUp } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '@/lib/api'
import { Badge, Button, Card, PageHeader, Skeleton, StatCard } from '@/components/ui'
import { formatCompact, formatNumber } from '@/lib/format'

const sourceData = [
  { name: 'Comentário', value: 54, color: '#0e7c66' },
  { name: 'DM', value: 28, color: '#12a183' },
  { name: 'Story', value: 12, color: '#ff6b57' },
  { name: 'Anúncio', value: 6, color: '#94a3b8' },
]

export function Analytics() {
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard })
  const { data: flows = [] } = useQuery({ queryKey: ['flows'], queryFn: api.listFlows })

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 lg:p-6">
      <PageHeader
        title="Métricas"
        description="Desempenho das automações, contatos e mensagens."
        actions={
          <>
            <div className="flex gap-1 rounded-lg bg-white p-1 text-xs shadow-card">
              {['7 dias', '30 dias', '90 dias'].map((label, index) => (
                <button
                  key={label}
                  className={`rounded-md px-2.5 py-1.5 ${index === 1 ? 'bg-brand-600 font-medium text-white' : 'text-ink-500'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <Button variant="secondary">
              <Download size={16} /> Exportar
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading || !data
          ? Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-24 w-full" />)
          : data.kpis.map((kpi) => (
              <StatCard key={kpi.label} label={kpi.label} value={kpi.value} change={kpi.change} suffix={kpi.suffix} />
            ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Mensagens por dia</h2>
              <p className="text-xs text-ink-500">Enviadas e recebidas no período</p>
            </div>
            <Badge tone="success">
              <TrendingUp size={11} /> +12,8%
            </Badge>
          </div>
          <div className="mt-4 h-64">
            {isLoading || !data ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.series} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Bar dataKey="mensagens" name="Mensagens" fill="#0e7c66" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold">Origem dos contatos</h2>
          <p className="text-xs text-ink-500">Distribuição no período</p>
          <div className="mt-2 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={sourceData} dataKey="value" nameKey="name" innerRadius={46} outerRadius={72} paddingAngle={2}>
                  {sourceData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 text-xs">
            {sourceData.map((entry) => (
              <div key={entry.name} className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                <span className="flex-1 text-ink-600">{entry.name}</span>
                <span className="font-medium tabular-nums">{entry.value}%</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-base font-semibold">Contatos acumulados</h2>
          <p className="text-xs text-ink-500">Crescimento da base</p>
          <div className="mt-4 h-56">
            {isLoading || !data ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.series} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Line type="monotone" dataKey="contatos" name="Contatos" stroke="#0e7c66" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="cliques" name="Cliques" stroke="#ff6b57" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-ink-300/70 p-5">
            <h2 className="text-base font-semibold">Desempenho por automação</h2>
            <p className="text-xs text-ink-500">Execuções, mensagens e cliques</p>
          </div>
          <div className="divide-y divide-ink-300/60">
            {flows.length === 0
              ? Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="m-4 h-10" />)
              : flows.slice(0, 5).map((flow) => (
                  <div key={flow.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{flow.name}</p>
                      <p className="truncate text-[11px] text-ink-500">{flow.trigger}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold tabular-nums">{formatNumber(flow.runs)}</p>
                      <p className="text-[10px] text-ink-400">execuções</p>
                    </div>
                    <div className="hidden w-16 text-right sm:block">
                      <p className="text-sm font-semibold tabular-nums">{formatCompact(flow.clicks)}</p>
                      <p className="text-[10px] text-ink-400">cliques</p>
                    </div>
                  </div>
                ))}
          </div>
        </Card>
      </div>
    </div>
  )
}
