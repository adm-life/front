import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Coins,
  ExternalLink,
  LineChart as LineChartIcon,
  Percent,
  Save,
  Sparkles,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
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
import { addMonths, currentMonth, formatCurrency, formatDate, formatPercent } from '@/lib/format'
import { annualFromMonthlySeries, inflationAdjusted, projectSeries } from '@/lib/finance'
import { saveScenario } from '@/lib/scenarios'
import { useAuth } from '@/stores/auth'
import { Badge, Button, Card, Field, Input, Modal, PageHeader, Segmented, StatCard } from '@/components/ui'

type Mode = 'invest' | 'goal'
type Frequency = 'monthly' | 'yearly'

function toNumber(value: string): number {
  const parsed = parseAmount(value)
  return Number.isFinite(parsed) ? parsed : 0
}

export function Projections() {
  const navigate = useNavigate()
  const user = useAuth((state) => state.user)
  const [mode, setMode] = useState<Mode>('invest')
  const [frequency, setFrequency] = useState<Frequency>('monthly')
  const [scenarioOpen, setScenarioOpen] = useState(false)
  const [scenarioName, setScenarioName] = useState('')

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
  const last = activeSeries[activeSeries.length - 1]
  const finalBalance = last?.balance ?? 0
  const contributed = last?.contributed ?? 0
  const interest = last?.interest ?? 0
  const realValue = inflationAdjusted(finalBalance, ipcaRate, months)
  const scenarioMonthly = mode === 'goal' ? requiredMonthly : monthlyContribution

  const goalMutation = useMutation({
    mutationFn: () =>
      api.goals.create({
        title: `Meta de ${formatCurrency(toNumber(target))}`,
        description: 'Criada a partir do “Quanto preciso” das Projeções.',
        targetAmount: toNumber(target),
        savedAmount: toNumber(initial),
        deadline: `${addMonths(currentMonth(), months)}-01`,
        status: 'active',
        monthlyContribution: Number(requiredMonthly.toFixed(2)),
        expectedAnnualRate: effectiveRate,
        template: null,
        emergencyMonths: null,
      }),
    onSuccess: () => {
      toast.success('Meta criada com o aporte mensal calculado.')
      navigate('/metas')
    },
    onError: (error: Error) => toast.error(error.message),
  })

  function adjustTermToTarget() {
    const targetValue = toNumber(target)
    if (targetValue <= 0) {
      toast.error('Informe um valor para atingir.')
      return
    }
    const initialValue = toNumber(initial)
    const monthly = mode === 'goal' ? requiredMonthly : monthlyContribution
    if (targetValue <= initialValue) {
      setYears('0.1')
      toast.success('O valor inicial já cobre o objetivo. Ajustamos o prazo para 1 mês.')
      return
    }
    if (monthly <= 0 && effectiveRate <= 0) {
      toast.error('Informe um aporte maior que zero para calcular o prazo.')
      return
    }
    for (let candidate = 1; candidate <= 720; candidate += 1) {
      const points = projectSeries({
        initial: initialValue,
        monthlyContribution: monthly,
        annualRate: effectiveRate,
        months: candidate,
      })
      const balance = points[points.length - 1]?.balance ?? 0
      if (balance >= targetValue) {
        setYears(String(Number((candidate / 12).toFixed(2))))
        toast.success(
          `Prazo ajustado para ${candidate} ${candidate === 1 ? 'mês' : 'meses'}: com esse aporte você chega a ${formatCurrency(targetValue)}.`,
        )
        return
      }
    }
    toast.error('Com esse aporte e taxa não dá para atingir o valor em 60 anos. Aumente o aporte ou a taxa.')
  }

  function confirmSaveScenario() {
    const name = scenarioName.trim() || `${mode === 'goal' ? 'Quanto preciso' : 'Quanto terei'} · ${formatCurrency(toNumber(target))}`
    saveScenario(user?.id, {
      name,
      type: 'projection',
      monthly: scenarioMonthly,
      total: finalBalance,
      interest,
      months,
      realFuture: realValue,
      note: mode === 'goal' ? 'Quanto preciso' : 'Quanto terei',
    })
    toast.success('Cenário salvo. Compare com outro em Simuladores → Comparar cenários.')
    setScenarioOpen(false)
    setScenarioName('')
  }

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
          <>
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: 'invest', label: 'Quanto terei' },
                { value: 'goal', label: 'Quanto preciso' },
              ]}
            />
            <Button variant="secondary" onClick={() => setScenarioOpen(true)}>
              <Save size={15} /> Salvar cenário
            </Button>
          </>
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

            {mode === 'invest' ? (
              <div className="rounded-lg border border-ink-300/70 bg-canvas/60 p-3">
                <Field label="Quero atingir (R$)">
                  <Input inputMode="decimal" value={target} onChange={(event) => setTarget(event.target.value)} />
                </Field>
                <Button className="mt-2 w-full" size="sm" variant="secondary" onClick={adjustTermToTarget}>
                  <Target size={14} /> Ajustar prazo para atingir {formatCurrency(toNumber(target))}
                </Button>
                <Button className="mt-1.5 w-full" size="sm" variant="ghost" onClick={() => setMode('goal')}>
                  Ver quanto preciso guardar por mês
                </Button>
              </div>
            ) : null}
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

          <p className="mt-3 text-[11px] leading-relaxed text-ink-500">
            <strong className="text-ink-700">Selic</strong> é a taxa básica de juros do Brasil, referência para rendimentos
            conservadores. <strong className="text-ink-700">Juro real</strong> é o rendimento acima da inflação (IPCA). O
            valor real abaixo desconta a inflação para mostrar o poder de compra de hoje.{' '}
            <a
              href="https://www.bcb.gov.br/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-brand-700 underline"
            >
              Fonte: BCB <ExternalLink size={10} />
            </a>
          </p>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <StatCard
              highlight
              label="Total projetado"
              value={formatCurrency(finalBalance)}
              tone="brand"
              icon={<TrendingUp size={16} />}
              hint={mode === 'goal' ? 'Quanto você terá ao final do prazo' : `Em ${Math.round(months / 12)} ano(s)`}
            />
            <StatCard
              highlight
              label={`Valor real (IPCA ${formatPercent(ipcaRate, 2)})`}
              value={formatCurrency(realValue)}
              tone="warning"
              icon={<Coins size={16} />}
              hint="Poder de compra de hoje, já descontada a inflação"
            />
            <StatCard
              label="Aportado"
              value={formatCurrency(contributed)}
              tone="neutral"
              icon={<Wallet size={16} />}
            />
            <StatCard
              label="Juros"
              value={formatCurrency(interest)}
              tone="success"
              icon={<LineChartIcon size={16} />}
              hint={contributed > 0 ? `${((interest / contributed) * 100).toFixed(0)}% sobre os aportes` : undefined}
            />
          </div>

          {mode === 'goal' ? (
            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Quanto preciso guardar por mês</h2>
                  <p className="mt-1 text-sm text-ink-500">
                    Para chegar a {formatCurrency(toNumber(target))} em {Math.round(months / 12)} ano(s) rendendo{' '}
                    {formatPercent(effectiveRate, 2)} ao ano.
                  </p>
                </div>
                <p className="text-2xl font-semibold text-brand-700">{formatCurrency(requiredMonthly)}/mês</p>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={() => goalMutation.mutate()} disabled={goalMutation.isPending}>
                  <Target size={14} /> {goalMutation.isPending ? 'Criando…' : 'Transformar em meta'}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setScenarioOpen(true)}>
                  <Save size={14} /> Salvar cenário
                </Button>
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
                  <Area type="monotone" dataKey="Total" stroke="#0e7c66" strokeWidth={2} fill="url(#totalGradient)" animationDuration={280} />
                  <Area type="monotone" dataKey="Aportes" stroke="#94a3b8" strokeWidth={1.5} fillOpacity={0} animationDuration={280} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
        <AlertTriangle size={15} className="mt-0.5 shrink-0" />
        <span>
          <strong>Projeção com juros compostos e taxa constante.</strong> É uma simulação, não promessa de rendimento.
          Rentabilidade passada não garante resultado futuro.
        </span>
      </div>

      <Link
        to="/simuladores?aba=cenarios"
        className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 underline"
      >
        Comparar cenários salvos <ExternalLink size={12} />
      </Link>

      <Modal
        open={scenarioOpen}
        onClose={() => setScenarioOpen(false)}
        title="Salvar cenário"
        description="Dê um nome para comparar depois com outro cenário. Fica salvo só neste navegador."
        footer={
          <>
            <Button variant="secondary" onClick={() => setScenarioOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={confirmSaveScenario}>
              <Save size={14} /> Salvar cenário
            </Button>
          </>
        }
      >
        <Field label="Nome do cenário" htmlFor="projection-scenario-name">
          <Input
            id="projection-scenario-name"
            value={scenarioName}
            onChange={(event) => setScenarioName(event.target.value)}
            placeholder={`${mode === 'goal' ? 'Quanto preciso' : 'Quanto terei'} · ${formatCurrency(toNumber(target))}`}
            autoFocus
          />
        </Field>
      </Modal>
    </div>
  )
}
