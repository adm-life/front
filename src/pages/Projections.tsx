import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Coins, LineChart as LineChartIcon, Percent, Sparkles, TrendingUp, Wallet } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '@/lib/api'
import { parseAmount } from '@/lib/csv'
import { formatCurrency, formatDate, formatPercent } from '@/lib/format'
import { annualFromMonthlySeries, inflationAdjusted, projectSeries } from '@/lib/finance'
import { Badge, Button, Card, Field, Input, PageHeader, Segmented, StatCard } from '@/components/ui'

type Mode = 'invest' | 'goal'
type Frequency = 'monthly' | 'yearly'

function toNumber(value: string): number {
  const parsed = parseAmount(value)
  return Number.isFinite(parsed) ? parsed : 0
}

export function Projections() {
  const [mode, setMode] = useState<Mode>('invest')
  const [frequency, setFrequency] = useState<Frequency>('monthly')

  const [initial, setInitial] = useState('1.000,00')
  const [contribution, setContribution] = useState('500,00')
  const [annualRate, setAnnualRate] = useState('')
  const [years, setYears] = useState('10')
  const [target, setTarget] = useState('100.000,00')

  const { data: selic } = useQuery({
    queryKey: ['integrations', 'selic'],
    queryFn: api.integrations.selic,
    retry: 0,
    staleTime: 30 * 60 * 1000,
  })

  const { data: ipca } = useQuery({
    queryKey: ['integrations', 'ipca'],
    queryFn: api.integrations.ipca,
    retry: 0,
    staleTime: 60 * 60 * 1000,
  })

  const selicRate = selic?.latest?.value ?? 10
  const ipcaRate = (ipca?.series ? annualFromMonthlySeries(ipca.series) : null) ?? 4.5
  const effectiveRate = annualRate ? toNumber(annualRate) : selicRate

  // Preenche a taxa com a Selic vigente uma única vez, para o campo não parecer bloqueado.
  const seededRate = useRef(false)
  useEffect(() => {
    if (seededRate.current) return
    if (!selic?.latest) return
    const latest = selic.latest.value
    seededRate.current = true
    setAnnualRate((current) => (current ? current : String(latest)))
  }, [selic])

  const months = Math.min(720, Math.max(1, Math.round(toNumber(years) * 12)))
  const monthlyContribution = frequency === 'monthly' ? toNumber(contribution) : toNumber(contribution) / 12

  const series = useMemo(
    () =>
      projectSeries({
        initial: toNumber(initial),
        monthlyContribution: mode === 'invest' ? monthlyContribution : 0,
        annualRate: effectiveRate,
        months,
      }),
    [initial, monthlyContribution, effectiveRate, months, mode],
  )

  const last = series[series.length - 1]
  const finalBalance = last?.balance ?? 0
  const contributed = last?.contributed ?? 0
  const interest = last?.interest ?? 0
  const realValue = inflationAdjusted(finalBalance, ipcaRate, months)

  const requiredMonthly = useMemo(() => {
    if (mode !== 'goal') return 0
    const goal = toNumber(target)
    const monthlyRate = Math.pow(1 + effectiveRate / 100, 1 / 12) - 1
    const factor = Math.pow(1 + monthlyRate, months)
    const futureInitial = toNumber(initial) * factor
    const remaining = Math.max(0, goal - futureInitial)
    if (monthlyRate === 0) return remaining / months
    return (remaining * monthlyRate) / (factor - 1)
  }, [mode, target, effectiveRate, months, initial])

  const goalProjection = useMemo(() => {
    if (mode !== 'goal') return null
    return projectSeries({
      initial: toNumber(initial),
      monthlyContribution: requiredMonthly,
      annualRate: effectiveRate,
      months,
    })
  }, [mode, initial, requiredMonthly, effectiveRate, months])

  const activeSeries = goalProjection ?? series

  const chartData = useMemo(() => {
    const stride = Math.max(1, Math.ceil(activeSeries.length / 90))
    return activeSeries
      .filter((_, index) => index % stride === 0 || index === activeSeries.length - 1)
      .map((point) => ({
        year: Number((point.month / 12).toFixed(1)),
        Aportes: point.contributed,
        Juros: point.interest,
        Total: point.balance,
      }))
  }, [activeSeries])

  return (
    <div className="space-y-5">
      <PageHeader
        title="Projeções"
        description="Veja onde seu dinheiro chega combinando aportes, juros compostos e inflação."
        actions={
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'invest', label: 'Quanto terei' },
              { value: 'goal', label: 'Quanto preciso' },
            ]}
          />
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-1">
          <div className="flex items-center gap-2">
            <Wallet size={18} className="text-brand-600" />
            <h2 className="text-base font-semibold">
              {mode === 'invest' ? 'Seus aportes' : 'Sua meta'}
            </h2>
          </div>

          <div className="mt-4 space-y-4">
            <Field label="Valor inicial">
              <Input inputMode="decimal" value={initial} onChange={(event) => setInitial(event.target.value)} />
            </Field>

            {mode === 'invest' ? (
              <Field label={frequency === 'monthly' ? 'Aporte mensal' : 'Aporte anual'}>
                <Input
                  inputMode="decimal"
                  value={contribution}
                  onChange={(event) => setContribution(event.target.value)}
                />
              </Field>
            ) : (
              <Field label="Quanto você quer juntar">
                <Input inputMode="decimal" value={target} onChange={(event) => setTarget(event.target.value)} />
              </Field>
            )}

            <div className="grid grid-cols-2 gap-2">
              <Segmented
                className="w-full"
                value={frequency}
                onChange={setFrequency}
                options={[
                  { value: 'monthly', label: 'Mensal' },
                  { value: 'yearly', label: 'Anual' },
                ]}
              />
              <Segmented
                className="w-full"
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'invest', label: 'Investir' },
                  { value: 'goal', label: 'Juntar' },
                ]}
              />
            </div>

            <Field
              label="Rendimento anual (%)"
              hint={
                selic?.latest
                  ? `Selic atual: ${formatPercent(selic.latest.value, 2)} (${formatDate(selic.latest.date)}).`
                  : 'Sem conexão com o BCB. Informe uma taxa.'
              }
            >
              <Input
                inputMode="decimal"
                value={annualRate}
                onChange={(event) => setAnnualRate(event.target.value)}
                placeholder={String(selicRate)}
              />
            </Field>

            <Field label="Prazo (anos)">
              <Input inputMode="numeric" value={years} onChange={(event) => setYears(event.target.value)} />
            </Field>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setAnnualRate(String(selicRate))}>
              <Sparkles size={14} /> Usar Selic
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setAnnualRate(String(ipcaRate + 4))}>
              <Percent size={14} /> Selic + juro real
            </Button>
            {selic?.latest ? <Badge tone="brand">fonte BCB</Badge> : null}
          </div>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <StatCard
              label="Total projetado"
              value={formatCurrency(mode === 'goal' ? activeSeries[activeSeries.length - 1]?.balance ?? 0 : finalBalance)}
              tone="brand"
              icon={<TrendingUp size={16} />}
            />
            <StatCard
              label="Aportado"
              value={formatCurrency(contributed)}
              tone="neutral"
              icon={<Coins size={16} />}
            />
            <StatCard
              label="Juros"
              value={formatCurrency(interest)}
              tone="success"
              icon={<LineChartIcon size={16} />}
              hint={contributed > 0 ? `${((interest / contributed) * 100).toFixed(0)}% sobre os aportes` : undefined}
            />
            <StatCard
              label={`Valor real (IPCA ${formatPercent(ipcaRate, 2)})`}
              value={formatCurrency(realValue)}
              tone="warning"
              hint="Poder de compra de hoje"
            />
          </div>

          {mode === 'goal' ? (
            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Aporte necessário</h2>
                  <p className="mt-1 text-sm text-ink-500">
                    Para chegar a {formatCurrency(toNumber(target))} em {Math.round(months / 12)} ano(s) rendendo{' '}
                    {formatPercent(effectiveRate, 2)} ao ano.
                  </p>
                </div>
                <p className="text-2xl font-semibold text-brand-700">{formatCurrency(requiredMonthly)}/mês</p>
              </div>
              <p className="mt-2 text-xs text-ink-400">
                Se o valor necessário for maior que sua capacidade atual, aumente o prazo ou reduza a meta.
              </p>
            </Card>
          ) : null}

          <Card className="p-5">
            <h2 className="text-base font-semibold">Evolução do patrimônio</h2>
            <p className="text-xs text-ink-500">Aportes acumulados versus juros compostos.</p>
            <div className="mt-4 h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="totalGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0e7c66" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#0e7c66" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="year"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={(value) => `${value}a`}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickFormatter={(value) => new Intl.NumberFormat('pt-BR', { notation: 'compact' }).format(Number(value))}
                    width={52}
                  />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value))}
                    labelFormatter={(label) => `${label} ano(s)`}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area type="monotone" dataKey="Total" stroke="#0e7c66" strokeWidth={2} fill="url(#totalGradient)" />
                  <Area type="monotone" dataKey="Aportes" stroke="#94a3b8" strokeWidth={1.5} fillOpacity={0} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>

      <div className="flex items-center gap-2 text-[11px] text-ink-400">
        <Percent size={13} />
        Projeção com juros compostos e taxa constante. Rentabilidade passada não garante resultado futuro.
      </div>
    </div>
  )
}
