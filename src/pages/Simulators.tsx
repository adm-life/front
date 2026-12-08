import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  Calculator,
  CheckCircle2,
  Info,
  Landmark,
  Percent,
  ShoppingBag,
  Sparkles,
  TrendingDown,
} from 'lucide-react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '@/lib/api'
import { parseAmount } from '@/lib/csv'
import { addMonths, currentMonth, formatCurrency, formatDate, formatNumber, formatPercent } from '@/lib/format'
import {
  compareCashVsInstallments,
  computeFinancing,
  monthlySeries,
  purchaseDecision,
  summarize,
} from '@/lib/finance'
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Progress,
  Segmented,
  Select,
} from '@/components/ui'

type Tab = 'financing' | 'installments' | 'buy'

function toNumber(value: string): number {
  const parsed = parseAmount(value)
  return Number.isFinite(parsed) ? parsed : 0
}

export function Simulators() {
  const [tab, setTab] = useState<Tab>('financing')

  // Financiamento
  const [assetValue, setAssetValue] = useState('30.000,00')
  const [downPayment, setDownPayment] = useState('5.000,00')
  const [annualRate, setAnnualRate] = useState('24')
  const [months, setMonths] = useState('36')
  const [fees, setFees] = useState('0')
  const [method, setMethod] = useState<'price' | 'sac'>('price')

  // Parcelar x à vista
  const [cashPrice, setCashPrice] = useState('3.000,00')
  const [discount, setDiscount] = useState('10')
  const [installments, setInstallments] = useState('10')
  const [investmentRate, setInvestmentRate] = useState('')

  // Posso comprar?
  const [buyAmount, setBuyAmount] = useState('1.000,00')
  const [buyInstallments, setBuyInstallments] = useState('1')

  const { data: currentTransactions = [] } = useQuery({
    queryKey: ['transactions', currentMonth()],
    queryFn: () => api.transactions.list({ month: currentMonth() }),
  })

  const historyRange = useMemo(
    () => ({ start: `${addMonths(currentMonth(), -3)}-01`, end: `${addMonths(currentMonth(), 1)}-01` }),
    [],
  )

  const { data: historyTransactions = [] } = useQuery({
    queryKey: ['transactions-range', historyRange.start, historyRange.end],
    queryFn: () => api.transactions.list({ startDate: historyRange.start, endDate: historyRange.end }),
  })

  const { data: selic } = useQuery({
    queryKey: ['integrations', 'selic'],
    queryFn: api.integrations.selic,
    retry: 0,
    staleTime: 30 * 60 * 1000,
  })

  const selicRate = selic?.latest?.value ?? 10
  const effectiveInvestmentRate = investmentRate ? toNumber(investmentRate) : selicRate

  // Preenche o rendimento com a Selic vigente uma única vez (campo continua editável).
  const seededRate = useRef(false)
  useEffect(() => {
    if (seededRate.current) return
    if (!selic?.latest) return
    const latest = selic.latest.value
    seededRate.current = true
    setInvestmentRate((current) => (current ? current : String(latest)))
  }, [selic])

  const principal = Math.max(0, toNumber(assetValue) - toNumber(downPayment))
  const term = Math.min(600, Math.max(1, Math.round(toNumber(months))))
  const rate = Math.max(0, toNumber(annualRate))

  const price = useMemo(
    () =>
      computeFinancing({
        principal,
        annualRate: rate,
        months: term,
        method: 'price',
        upfrontFees: toNumber(fees),
      }),
    [principal, rate, term, fees],
  )

  const sac = useMemo(
    () =>
      computeFinancing({
        principal,
        annualRate: rate,
        months: term,
        method: 'sac',
        upfrontFees: toNumber(fees),
      }),
    [principal, rate, term, fees],
  )

  const selected = method === 'price' ? price : sac

  const chartData = useMemo(() => {
    const stride = Math.max(1, Math.ceil(term / 120))
    const points: Array<{ month: number; PRICE: number; SAC: number }> = []
    for (let month = 0; month <= term; month += stride) {
      const priceRow = month === 0 ? null : price.schedule[month - 1]
      const sacRow = month === 0 ? null : sac.schedule[month - 1]
      points.push({
        month,
        PRICE: priceRow?.balance ?? principal,
        SAC: sacRow?.balance ?? principal,
      })
    }
    return points
  }, [price.schedule, sac.schedule, term, principal])

  const comparison = useMemo(
    () =>
      compareCashVsInstallments({
        cashPrice: toNumber(cashPrice),
        discountPercent: toNumber(discount),
        installments: Math.max(1, Math.round(toNumber(installments))),
        annualRate: effectiveInvestmentRate,
      }),
    [cashPrice, discount, installments, effectiveInvestmentRate],
  )

  const parceladoBetter = comparison.better === 'installments'

  // "Posso comprar?" — sobra do mês corrente e sobra típica dos meses fechados.
  const buyMonthlyFree = useMemo(() => {
    const summary = summarize(currentTransactions)
    return Math.max(0, summary.balance - summary.pendingExpense)
  }, [currentTransactions])

  const buyTypicalFree = useMemo(() => {
    const points = monthlySeries(historyTransactions).filter((point) => point.month !== currentMonth())
    if (points.length === 0) return 0
    const average = points.reduce((total, point) => total + point.balance, 0) / points.length
    return Math.max(0, average)
  }, [historyTransactions])

  const decision = useMemo(
    () =>
      purchaseDecision({
        amount: toNumber(buyAmount),
        installments: toNumber(buyInstallments) || 1,
        monthlyFree: buyMonthlyFree,
        typicalFree: buyTypicalFree,
      }),
    [buyAmount, buyInstallments, buyMonthlyFree, buyTypicalFree],
  )

  const decisionShare = Math.round(decision.share * 100)

  const verdict = !decision.hasData
    ? {
        tone: 'neutral' as const,
        label: 'Sem histórico ainda',
        message:
          'Ainda não há sobra registrada suficiente para uma resposta personalizada. Registre receitas e despesas por um mês e volte aqui: a resposta passa a usar a sua realidade.',
      }
    : decision.level === 'ok'
      ? {
          tone: 'success' as const,
          label: 'Cabe tranquilo',
          message: `A parcela usa ${decisionShare}% da sua sobra típica. Dá para comprar sem apertar o mês — e ainda sobra espaço para as metas.`,
        }
      : decision.level === 'tight'
        ? {
            tone: 'warning' as const,
            label: 'Dá, mas aperta',
            message: `A parcela usa ${decisionShare}% da sua sobra típica. Cabe, mas qualquer imprevisto no mês fica sem folga.`,
          }
        : decision.level === 'risky'
          ? {
              tone: 'warning' as const,
              label: 'Compromete quase tudo',
              message: `A parcela consome ${decisionShare}% da sua sobra típica. Só vale se você já tiver reserva separada para o mês.`,
            }
          : {
              tone: 'danger' as const,
              label: 'Melhor não agora',
              message: `A parcela consome ${decisionShare}% da sua sobra típica — mais do que sobra por mês. Vale juntar por alguns meses ou procurar uma versão mais barata.`,
            }

  const tableRows = useMemo(() => {
    const rows = selected.schedule
    if (rows.length <= 24) return rows.map((row) => ({ ...row, key: row.month }))
    const first = rows.slice(0, 12)
    const last = rows.slice(-6)
    return [...first, ...last].map((row) => ({ ...row, key: row.month }))
  }, [selected.schedule])

  return (
    <div className="space-y-5">
      <PageHeader
        title="Simuladores"
        description="Cálculos feitos na memória do navegador. A API só recebe números quando você decidir salvar algo."
        actions={
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: 'financing', label: 'Financiamento' },
              { value: 'installments', label: 'Vale a pena parcelar?' },
              { value: 'buy', label: 'Posso comprar?' },
            ]}
          />
        }
      />

      {tab === 'financing' ? (
        <>
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Landmark size={18} className="text-brand-600" />
              <h2 className="text-base font-semibold">Dados do financiamento</h2>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Valor do bem">
                <Input inputMode="decimal" value={assetValue} onChange={(event) => setAssetValue(event.target.value)} />
              </Field>
              <Field label="Entrada">
                <Input inputMode="decimal" value={downPayment} onChange={(event) => setDownPayment(event.target.value)} />
              </Field>
              <Field label="Taxa de juros anual (%)" hint="Juros nominais ao ano.">
                <Input inputMode="decimal" value={annualRate} onChange={(event) => setAnnualRate(event.target.value)} />
              </Field>
              <Field label="Prazo (meses)">
                <Input inputMode="numeric" value={months} onChange={(event) => setMonths(event.target.value)} />
              </Field>
              <Field label="Tarifas e seguros (R$)" hint="Somados ao custo total.">
                <Input inputMode="decimal" value={fees} onChange={(event) => setFees(event.target.value)} />
              </Field>
              <Field label="Sistema de amortização">
                <Select value={method} onChange={(event) => setMethod(event.target.value as 'price' | 'sac')}>
                  <option value="price">PRICE — parcelas fixas</option>
                  <option value="sac">SAC — parcelas decrescentes</option>
                </Select>
              </Field>
            </div>

            <div className="mt-3 rounded-lg bg-canvas px-3 py-2 text-xs text-ink-500">
              Valor financiado: <strong className="text-ink-700">{formatCurrency(principal)}</strong> · taxa mensal
              equivalente: <strong className="text-ink-700">{formatPercent((Math.pow(1 + rate / 100, 1 / 12) - 1) * 100, 4)}</strong>
            </div>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            {[
              { result: price, label: 'PRICE', detail: 'Parcela fixa' },
              { result: sac, label: 'SAC', detail: 'Parcela decrescente' },
            ].map((item) => (
              <Card key={item.label} className={`p-5 ${method === item.result.method ? 'ring-2 ring-brand-500/30' : ''}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-ink-800">{item.label}</p>
                    <p className="text-xs text-ink-500">{item.detail}</p>
                  </div>
                  {method === item.result.method ? <Badge tone="brand">Selecionado</Badge> : null}
                </div>
                <p className="mt-3 text-xs uppercase tracking-wide text-ink-500">
                  {item.result.method === 'price' ? 'Parcela' : '1ª parcela'}
                </p>
                <p className="text-2xl font-semibold tabular-nums">{formatCurrency(item.result.installmentFirst)}</p>
                {item.result.method === 'sac' ? (
                  <p className="text-xs text-ink-500">
                    Última parcela: <span className="font-medium text-ink-700">{formatCurrency(item.result.installmentLast)}</span>
                  </p>
                ) : null}
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-ink-500">Total pago</p>
                    <p className="font-semibold tabular-nums">{formatCurrency(item.result.totalPaid)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-500">Juros</p>
                    <p className="font-semibold tabular-nums text-red-600">{formatCurrency(item.result.totalInterest)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-500">CET aproximado</p>
                    <p className="font-semibold tabular-nums text-amber-700">
                      {formatPercent(item.result.cetAnnual, 2)} a.a.
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-ink-500">Tarifas</p>
                    <p className="font-semibold tabular-nums">{formatCurrency(item.result.totalFees)}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Card className="p-5">
            <h2 className="text-base font-semibold">Evolução do saldo devedor</h2>
            <div className="mt-4 h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="month" domain={[0, term]} tickCount={7} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickFormatter={(value) => new Intl.NumberFormat('pt-BR', { notation: 'compact' }).format(Number(value))}
                    width={56}
                  />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value))}
                    labelFormatter={(label) => `Mês ${label}`}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="PRICE" stroke="#0e7c66" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="SAC" stroke="#e9c46a" dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-300/60 px-5 py-3">
              <h2 className="text-base font-semibold">Parcelas — {method.toUpperCase()}</h2>
              <Badge tone="neutral">{term} meses</Badge>
            </div>
            <div className="scrollbar-thin max-h-[420px] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-canvas text-xs uppercase tracking-wide text-ink-500">
                  <tr>
                    <th className="px-4 py-2 font-medium">Mês</th>
                    <th className="px-4 py-2 text-right font-medium">Parcela</th>
                    <th className="px-4 py-2 text-right font-medium">Juros</th>
                    <th className="px-4 py-2 text-right font-medium">Amortização</th>
                    <th className="px-4 py-2 text-right font-medium">Saldo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-300/40">
                  {tableRows.map((row) => (
                    <tr key={row.key}>
                      <td className="px-4 py-1.5 text-ink-600">{row.month}</td>
                      <td className="px-4 py-1.5 text-right tabular-nums">{formatCurrency(row.installment)}</td>
                      <td className="px-4 py-1.5 text-right tabular-nums text-red-600">{formatCurrency(row.interest)}</td>
                      <td className="px-4 py-1.5 text-right tabular-nums">{formatCurrency(row.amortization)}</td>
                      <td className="px-4 py-1.5 text-right tabular-nums text-ink-600">{formatCurrency(row.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {term > 18 ? (
              <p className="border-t border-ink-300/60 px-4 py-2 text-[11px] text-ink-400">
                Role a tabela para ver todas as {term} parcelas — resumo com as 12 primeiras e as 6 últimas.
              </p>
            ) : null}
          </Card>

          <div className="flex items-start gap-2 rounded-lg border border-ink-300/70 bg-surface px-3 py-2 text-xs text-ink-500">
            <Info size={14} className="mt-0.5 shrink-0" />
            O CET é uma aproximação calculada por fluxo de caixa (TIR mensal) com as tarifas informadas. Não substitui a
            proposta oficial da instituição financeira.
          </div>
        </>
      ) : tab === 'installments' ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-1">
            <div className="flex items-center gap-2">
              <ShoppingBag size={18} className="text-brand-600" />
              <h2 className="text-base font-semibold">Dados da compra</h2>
            </div>

            <div className="mt-4 space-y-4">
              <Field label="Valor à vista (sem desconto)">
                <Input inputMode="decimal" value={cashPrice} onChange={(event) => setCashPrice(event.target.value)} />
              </Field>
              <Field label="Desconto para pagamento à vista (%)">
                <Input inputMode="decimal" value={discount} onChange={(event) => setDiscount(event.target.value)} />
              </Field>
              <Field label="Número de parcelas sem juros">
                <Input inputMode="numeric" value={installments} onChange={(event) => setInstallments(event.target.value)} />
              </Field>
              <Field
                label="Rendimento anual do dinheiro (%)"
                hint={
                  selic?.latest
                    ? `Selic atual: ${formatPercent(selic.latest.value, 2)} (${formatDate(selic.latest.date)}). Edite para simular CDI ou outro.`
                    : 'Sem conexão com o Banco Central. Informe uma taxa.'
                }
              >
                <Input
                  inputMode="decimal"
                  value={investmentRate}
                  onChange={(event) => setInvestmentRate(event.target.value)}
                  placeholder={`${selicRate}`}
                />
              </Field>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setInvestmentRate(String(selicRate))}
              >
                <Sparkles size={14} /> Usar Selic
              </Button>
              {selic?.latest ? (
                <Badge tone="brand">
                  <Percent size={11} /> fonte BCB
                </Badge>
              ) : null}
            </div>
          </Card>

          <div className="space-y-4 lg:col-span-2">
            <Card className={`p-5 ${parceladoBetter ? 'border-brand-300 bg-brand-50/40' : 'border-accent-300 bg-accent-50/40'}`}>
              <div className="flex items-start gap-3">
                <span
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                    parceladoBetter ? 'bg-brand-100 text-brand-700' : 'bg-accent-100 text-accent-800'
                  }`}
                >
                  {parceladoBetter ? <CheckCircle2 size={20} /> : <TrendingDown size={20} />}
                </span>
                <div>
                  <h2 className="text-lg font-semibold">
                    {parceladoBetter ? 'Parcelar tende a valer mais a pena' : 'Pagar à vista sai na frente'}
                  </h2>
                  <p className="mt-1 text-sm text-ink-600">
                    {parceladoBetter
                      ? `Mantendo o dinheiro rendendo a ${formatPercent(effectiveInvestmentRate, 2)} ao ano, o valor presente das parcelas é menor que o preço à vista com desconto.`
                      : `O desconto à vista supera o rendimento estimado de ${formatPercent(effectiveInvestmentRate, 2)} ao ano no período.`}
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="min-w-0 rounded-lg bg-surface/80 p-3.5">
                  <p className="text-xs text-ink-500">À vista com desconto</p>
                  <p className="text-lg font-semibold tabular-nums">{formatCurrency(comparison.cashWithDiscount)}</p>
                </div>
                <div className="min-w-0 rounded-lg bg-surface/80 p-3.5">
                  <p className="text-xs text-ink-500">Parcela</p>
                  <p className="text-lg font-semibold tabular-nums">{formatCurrency(comparison.installmentValue)}</p>
                </div>
                <div className="min-w-0 rounded-lg bg-surface/80 p-3.5">
                  <p className="text-xs text-ink-500">Valor presente das parcelas</p>
                  <p className="text-lg font-semibold tabular-nums">{formatCurrency(comparison.presentValueInstallments)}</p>
                </div>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-base font-semibold">Como interpretar</h2>
              <div className="mt-3 space-y-2 text-sm text-ink-600">
                <p>
                  A comparação traz todas as parcelas para valor presente usando a taxa de rendimento do seu dinheiro.
                  Se o valor presente das parcelas for menor que o preço à vista, parcelar libera caixa hoje.
                </p>
                <p>
                  Vantagem estimada:{' '}
                  <strong className={comparison.advantage >= 0 ? 'text-brand-700' : 'text-red-600'}>
                    {formatCurrency(Math.abs(comparison.advantage))}
                  </strong>{' '}
                  {comparison.advantage >= 0 ? 'a favor de parcelar' : 'a favor de pagar à vista'} (em valor presente).
                </p>
                <p className="text-xs text-ink-400">
                  Cenário sem juros no parcelamento e sem considerar inflação do produto. Use como apoio à decisão, não
                  como recomendação de investimento.
                </p>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-base font-semibold">Se você investir o valor à vista</h2>
              {comparison.advantage > 0 ? (
                <p className="mt-2 text-sm text-ink-600">
                  Em {Math.max(1, Math.round(toNumber(installments)))} meses, a vantagem de parcelar pode chegar a{' '}
                  <strong className="text-brand-700">{formatCurrency(comparison.futureValueIfInvested)}</strong> em valor
                  futuro — desde que você efetivamente invista a diferença em vez de gastá-la.
                </p>
              ) : (
                <p className="mt-2 text-sm text-ink-600">
                  Neste cenário, o desconto à vista já é maior que o rendimento estimado. Investir a diferença não
                  compensa o desconto perdido, então pagar à vista com desconto é a melhor escolha.
                </p>
              )}
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-1">
            <div className="flex items-center gap-2">
              <ShoppingBag size={18} className="text-brand-600" />
              <h2 className="text-base font-semibold">A compra</h2>
            </div>

            <div className="mt-4 space-y-4">
              <Field label="Valor total (R$)">
                <Input inputMode="decimal" value={buyAmount} onChange={(event) => setBuyAmount(event.target.value)} />
              </Field>
              <Field label="Em quantas parcelas?" hint="Sem juros. Use 1 para pagamento à vista.">
                <Input
                  inputMode="numeric"
                  value={buyInstallments}
                  onChange={(event) => setBuyInstallments(event.target.value)}
                />
              </Field>
            </div>

            <div className="mt-4 rounded-lg bg-canvas p-3 text-[11px] leading-relaxed text-ink-500">
              A resposta usa a sobra dos seus meses fechados e as contas pendentes deste mês. Tudo é calculado aqui no
              navegador.
            </div>
          </Card>

          <Card className="p-5 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Resposta</h2>
              <Badge tone={verdict.tone}>{verdict.label}</Badge>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-ink-600">{verdict.message}</p>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="min-w-0 rounded-lg bg-surface/80 p-3.5">
                <p className="text-xs text-ink-500">Parcela</p>
                <p className="text-lg font-semibold tabular-nums">{formatCurrency(decision.installmentAmount)}</p>
              </div>
              <div className="min-w-0 rounded-lg bg-surface/80 p-3.5">
                <p className="text-xs text-ink-500">Sobra típica por mês</p>
                <p className="text-lg font-semibold tabular-nums">
                  {decision.hasData ? formatCurrency(decision.baseFree) : '—'}
                </p>
              </div>
              <div className="min-w-0 rounded-lg bg-surface/80 p-3.5">
                <p className="text-xs text-ink-500">Compromete da sobra</p>
                <p className="text-lg font-semibold tabular-nums">
                  {decision.hasData ? formatPercent(decision.share * 100, 0) : '—'}
                </p>
              </div>
            </div>

            {decision.hasData ? (
              <>
                <Progress
                  value={Math.min(100, decision.share * 100)}
                  tone={decision.level === 'no' ? 'danger' : decision.level === 'ok' ? 'brand' : 'accent'}
                  className="mt-4"
                />
                <p className="mt-2 text-xs text-ink-500">
                  A compra inteira equivale a {formatNumber(decision.monthsOfSaving, 1)}{' '}
                  {decision.monthsOfSaving === 1 ? 'mês' : 'meses'} da sua sobra típica.
                </p>
              </>
            ) : null}

            <div className="mt-4">
              <Link to="/metas" className="text-xs font-medium text-brand-700 hover:underline">
                Ver como isso afeta suas metas →
              </Link>
            </div>
          </Card>
        </div>
      )}

      <div className="flex items-center gap-2 text-[11px] text-ink-400">
        <Calculator size={13} />
        Todos os cálculos acontecem no navegador, usando as taxas que você informar.
      </div>
    </div>
  )
}
