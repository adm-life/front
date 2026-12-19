import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUpDown,
  Calculator,
  CheckCircle2,
  Copy,
  Info,
  KanbanSquare,
  Landmark,
  Percent,
  Save,
  Share2,
  ShoppingBag,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
} from 'lucide-react'
import { toast } from 'sonner'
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
  LOAN_SYSTEM_LABELS,
  compareInterestSystems,
  implicitMonthlyRate,
  reverseLoan,
  type LoanSystem,
} from '@/lib/valuation'
import { loadScenarios, removeScenario, saveScenario, SCENARIO_TYPE_LABELS } from '@/lib/scenarios'
import { copyResultText, generateShareCardBlob, shareOrDownloadCard, type ShareCardInput } from '@/lib/shareCard'
import { useAuth } from '@/stores/auth'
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
  Segmented,
  Select,
} from '@/components/ui'
import type { Scenario } from '@/types'

type Tab = 'financing' | 'installments' | 'buy' | 'value' | 'cenarios'
const TABS: Tab[] = ['financing', 'installments', 'buy', 'value', 'cenarios']

function toNumber(value: string): number {
  const parsed = parseAmount(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const FINANCING_DEFAULTS = {
  assetValue: '30.000,00',
  downPayment: '5.000,00',
  annualRate: '24',
  months: '36',
  fees: '0',
}

type ScenarioDraft = {
  name: string
  data: Omit<Scenario, 'id' | 'createdAt' | 'name'>
}

export function Simulators() {
  const navigate = useNavigate()
  const user = useAuth((state) => state.user)
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('aba') as Tab | null
  const [tab, setTabState] = useState<Tab>(
    requestedTab && TABS.includes(requestedTab) ? requestedTab : 'financing',
  )
  const [scenarios, setScenarios] = useState<Scenario[]>(() => loadScenarios(user?.id))
  const [scenarioA, setScenarioA] = useState('')
  const [scenarioB, setScenarioB] = useState('')
  const [scenarioDraft, setScenarioDraft] = useState<ScenarioDraft | null>(null)
  const [creatingPlan, setCreatingPlan] = useState(false)

  function setTab(next: Tab) {
    setTabState(next)
    // Mantém ?aba= sincronizado para links externos (ex.: Projeções → Comparar cenários).
    if (next !== requestedTab) {
      setSearchParams(next === 'financing' ? {} : { aba: next }, { replace: true })
    }
  }

  // Financiamento
  const [assetValue, setAssetValue] = useState(FINANCING_DEFAULTS.assetValue)
  const [downPayment, setDownPayment] = useState(FINANCING_DEFAULTS.downPayment)
  const [annualRate, setAnnualRate] = useState(FINANCING_DEFAULTS.annualRate)
  const [months, setMonths] = useState(FINANCING_DEFAULTS.months)
  const [fees, setFees] = useState(FINANCING_DEFAULTS.fees)
  const [method, setMethod] = useState<'price' | 'sac'>('price')

  // Parcelar x à vista
  const [cashPrice, setCashPrice] = useState('3.000,00')
  const [discount, setDiscount] = useState('10')
  const [installments, setInstallments] = useState('10')
  const [investmentRate, setInvestmentRate] = useState('')

  // Posso comprar?
  const [buyAmount, setBuyAmount] = useState('1.000,00')
  const [buyInstallments, setBuyInstallments] = useState('1')

  // Valor real (pelas parcelas)
  const [valueMode, setValueMode] = useState<'installments' | 'price'>('installments')
  const [downPaymentValue, setDownPaymentValue] = useState('0')
  const [installmentValue, setInstallmentValue] = useState('450,00')
  const [installmentCount, setInstallmentCount] = useState('12')
  const [loanSystem, setLoanSystem] = useState<LoanSystem>('compound')
  const [loanRate, setLoanRate] = useState('2')
  const [loanFees, setLoanFees] = useState('0')
  const [feesFinanced, setFeesFinanced] = useState(true)
  const [listPrice, setListPrice] = useState('')

  // Valor real (pelo preço anunciado)
  const [realPrice, setRealPrice] = useState('5.000,00')
  const [realDownPayment, setRealDownPayment] = useState('500,00')
  const [realRate, setRealRate] = useState('2')
  const [realMonths, setRealMonths] = useState('12')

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

  const loan = useMemo(
    () =>
      reverseLoan({
        installment: toNumber(installmentValue),
        months: toNumber(installmentCount) || 1,
        downPayment: toNumber(downPaymentValue),
        system: loanSystem,
        monthlyRatePercent: toNumber(loanRate),
        fees: toNumber(loanFees),
        feesFinanced,
      }),
    [installmentValue, installmentCount, downPaymentValue, loanSystem, loanRate, loanFees, feesFinanced],
  )

  const cashListPrice = listPrice && toNumber(listPrice) > 0 ? toNumber(listPrice) : null
  const hasCashPrice = cashListPrice !== null
  const productValue = hasCashPrice ? cashListPrice : loan.productValue
  const totalCost = Math.max(0, loan.totalPaid - productValue)

  // Quando o preço à vista é conhecido, ele é o valor real do produto e o CET
  // passa a comparar as parcelas com esse valor. Sem ele, o CET sai do próprio
  // valor financiado implícito.
  const cetBase = hasCashPrice
    ? cashListPrice - toNumber(downPaymentValue) - (feesFinanced ? 0 : loan.fees)
    : loan.financed - loan.fees
  const cetMonthly = hasCashPrice
    ? cetBase > 0.01
      ? implicitMonthlyRate(
          toNumber(installmentValue),
          Math.max(1, Math.round(toNumber(installmentCount) || 1)),
          cetBase,
        )
      : null
    : loan.cetMonthly
  const cetAnnual =
    cetMonthly === null ? null : (Math.pow(1 + cetMonthly / 100, 12) - 1) * 100

  const impliedGap = hasCashPrice ? loan.productValue - cashListPrice : null
  const overCashAmount = hasCashPrice ? loan.totalPaid - cashListPrice : null
  const overCashPercent =
    hasCashPrice && cashListPrice ? ((overCashAmount ?? 0) / cashListPrice) * 100 : null

  const systemText =
    loanSystem === 'none'
      ? 'Sem juros'
      : `${LOAN_SYSTEM_LABELS[loanSystem]} a ${formatPercent(toNumber(loanRate), 2)} ao mês`

  const systems = useMemo(
    () =>
      compareInterestSystems({
        price: toNumber(realPrice),
        downPayment: toNumber(realDownPayment),
        months: toNumber(realMonths) || 1,
        monthlyRatePercent: toNumber(realRate),
      }),
    [realPrice, realDownPayment, realMonths, realRate],
  )

  const cheapestSystem = useMemo(
    () => systems.reduce((best, item) => (item.totalPaid < best.totalPaid ? item : best), systems[0]),
    [systems],
  )

  const financingDirty =
    assetValue !== FINANCING_DEFAULTS.assetValue ||
    downPayment !== FINANCING_DEFAULTS.downPayment ||
    annualRate !== FINANCING_DEFAULTS.annualRate ||
    months !== FINANCING_DEFAULTS.months ||
    fees !== FINANCING_DEFAULTS.fees

  const interestGap = price.totalInterest - sac.totalInterest
  const financingSentence =
    interestGap >= 0
      ? `No PRICE a parcela é fixa de ${formatCurrency(price.installmentFirst)}, mas no fim você paga ${formatCurrency(interestGap)} a mais de juros que no SAC.`
      : `No SAC você paga ${formatCurrency(Math.abs(interestGap))} a menos de juros no total; no PRICE a parcela é fixa de ${formatCurrency(price.installmentFirst)}.`

  const financingText = [
    `Simulei no Kalisto: ${formatCurrency(principal)} financiados em ${term} meses a ${formatPercent(rate, 2)} ao ano.`,
    `PRICE: parcela fixa de ${formatCurrency(price.installmentFirst)} · total ${formatCurrency(price.totalPaid)} · juros ${formatCurrency(price.totalInterest)}.`,
    `SAC: 1ª parcela ${formatCurrency(sac.installmentFirst)} (última ${formatCurrency(sac.installmentLast)}) · total ${formatCurrency(sac.totalPaid)} · juros ${formatCurrency(sac.totalInterest)}.`,
    financingSentence,
  ].join('\n')

  const financingCard: ShareCardInput = {
    eyebrow: 'Simulador de financiamento',
    title: `${formatCurrency(principal)} em ${term} meses`,
    verdict: financingSentence,
    lines: [
      { label: 'PRICE · parcela fixa', value: formatCurrency(price.installmentFirst) },
      { label: 'SAC · 1ª parcela', value: formatCurrency(sac.installmentFirst) },
      { label: 'Total pago no PRICE', value: formatCurrency(price.totalPaid) },
      { label: 'Total pago no SAC', value: formatCurrency(sac.totalPaid) },
      { label: 'Diferença de juros', value: formatCurrency(Math.abs(interestGap)), highlight: true },
    ],
    footnote: `Taxa ${formatPercent(rate, 2)} ao ano · ${term} meses · simulação no Kalisto.`,
  }

  const installmentsHeadline = parceladoBetter ? 'Parcelar tende a valer mais a pena' : 'Pagar à vista sai na frente'
  const installmentsText = [
    `Simulei no Kalisto: ${formatCurrency(toNumber(cashPrice))} à vista (${formatCurrency(comparison.cashWithDiscount)} com desconto) ou ${Math.max(1, Math.round(toNumber(installments)))}x de ${formatCurrency(comparison.installmentValue)}.`,
    `${installmentsHeadline}: vantagem de ${formatCurrency(Math.abs(comparison.advantage))} a favor de ${comparison.advantage >= 0 ? 'parcelar' : 'pagar à vista'}.`,
    `Valor presente das parcelas: ${formatCurrency(comparison.presentValueInstallments)} a ${formatPercent(effectiveInvestmentRate, 2)} ao ano.`,
  ].join('\n')
  const installmentsCard: ShareCardInput = {
    eyebrow: 'Vale a pena parcelar?',
    title: `${formatCurrency(toNumber(cashPrice))} em ${Math.max(1, Math.round(toNumber(installments)))}x`,
    verdict: installmentsHeadline,
    lines: [
      { label: 'À vista com desconto', value: formatCurrency(comparison.cashWithDiscount) },
      { label: 'Parcela', value: formatCurrency(comparison.installmentValue) },
      { label: 'Valor presente das parcelas', value: formatCurrency(comparison.presentValueInstallments) },
      {
        label: comparison.advantage >= 0 ? 'Vantagem de parcelar' : 'Vantagem de pagar à vista',
        value: formatCurrency(Math.abs(comparison.advantage)),
        highlight: true,
      },
    ],
    footnote: `Rendimento considerado: ${formatPercent(effectiveInvestmentRate, 2)} ao ano · simulação no Kalisto.`,
  }

  const trafficState: 'unknown' | 'green' | 'yellow' | 'red' = !decision.hasData
    ? 'unknown'
    : decision.level === 'ok'
      ? 'green'
      : decision.level === 'tight'
        ? 'yellow'
        : 'red'
  const buyLabel =
    trafficState === 'unknown'
      ? 'Sem histórico ainda'
      : trafficState === 'green'
        ? 'Cabe tranquilo'
        : trafficState === 'yellow'
          ? 'Dá, mas aperta'
          : 'Melhor não agora'
  const buyMessage =
    trafficState === 'unknown'
      ? 'Ainda não há sobra registrada suficiente para uma resposta personalizada. Registre receitas e despesas por um mês e volte aqui: a resposta passa a usar a sua realidade.'
      : trafficState === 'green'
        ? `A parcela usa ${decisionShare}% da sua sobra típica. Dá para comprar sem apertar o mês — e ainda sobra espaço para as metas.`
        : trafficState === 'yellow'
          ? `A parcela usa ${decisionShare}% da sua sobra típica. Cabe, mas qualquer imprevisto no mês fica sem folga.`
          : `A parcela consome ${decisionShare}% da sua sobra típica — mais do que sobra por mês ou quase tudo. Vale juntar por alguns meses ou procurar uma versão mais barata.`

  const buyText = [
    `Posso comprar? ${formatCurrency(toNumber(buyAmount))} em ${Math.max(1, Math.round(toNumber(buyInstallments)))}x de ${formatCurrency(decision.installmentAmount)}.`,
    `Resposta do Kalisto: ${buyLabel}. ${buyMessage}`,
    decision.hasData
      ? `Sobra típica: ${formatCurrency(decision.baseFree)}/mês · a compra inteira equivale a ${formatNumber(decision.monthsOfSaving, 1)} meses de sobra.`
      : '',
  ]
    .filter(Boolean)
    .join('\n')
  const buyCard: ShareCardInput = {
    eyebrow: 'Posso comprar?',
    title: `${formatCurrency(toNumber(buyAmount))} em ${Math.max(1, Math.round(toNumber(buyInstallments)))}x`,
    verdict: `${buyLabel} — ${buyMessage}`,
    lines: [
      { label: 'Parcela', value: formatCurrency(decision.installmentAmount), highlight: true },
      { label: 'Sobra típica por mês', value: decision.hasData ? formatCurrency(decision.baseFree) : '—' },
      { label: 'Compromete da sobra', value: decision.hasData ? formatPercent(decision.share * 100, 0) : '—' },
      { label: 'Meses de sobra equivalentes', value: decision.hasData ? formatNumber(decision.monthsOfSaving, 1) : '—' },
    ],
    footnote: 'Resposta calculada sobre os seus lançamentos, no seu navegador.',
  }

  const valueMonths = Math.max(1, Math.round(toNumber(valueMode === 'installments' ? installmentCount : realMonths) || 1))
  const valueMonthly = valueMode === 'installments' ? toNumber(installmentValue) : cheapestSystem?.firstInstallment ?? 0
  const valueTotal =
    valueMode === 'installments' ? loan.totalPaid : cheapestSystem?.totalPaid ?? 0
  const valueInterest =
    valueMode === 'installments' ? Math.max(0, loan.totalPaid - productValue) : cheapestSystem?.totalInterest ?? 0
  const valueText = [
    `Valor real no Kalisto: ${valueMode === 'installments' ? LOAN_SYSTEM_LABELS[loanSystem] : 'melhor sistema'} em ${valueMonths} parcelas de ${formatCurrency(valueMonthly)}.`,
    `Total pago: ${formatCurrency(valueTotal)} · juros/custo: ${formatCurrency(valueInterest)}.`,
    valueMode === 'installments' && cetMonthly !== null
      ? `CET aproximado: ${formatPercent(cetMonthly, 2)} ao mês (${formatPercent(cetAnnual ?? 0, 1)} ao ano).`
      : `Sistema com menor custo: ${cheapestSystem?.label ?? '—'}.`,
  ].join('\n')
  const valueCard: ShareCardInput = {
    eyebrow: 'Valor real',
    title: `${formatCurrency(valueMode === 'installments' ? productValue : toNumber(realPrice))} de verdade`,
    verdict: valueMode === 'installments' && cetMonthly !== null
      ? `CET aproximado de ${formatPercent(cetMonthly, 2)} ao mês.`
      : `Menor custo: ${cheapestSystem?.label ?? 'ajuste os dados'}.`,
    lines: [
      { label: 'Parcela', value: formatCurrency(valueMonthly) },
      { label: 'Total pago', value: formatCurrency(valueTotal) },
      { label: 'Juros + custo', value: formatCurrency(valueInterest), highlight: true },
      { label: 'Prazo', value: `${valueMonths} meses` },
    ],
    footnote: 'CET aproximado por fluxo de caixa. Não substitui a proposta oficial.',
  }

  async function handleCopy(text: string) {
    const ok = await copyResultText(text)
    if (ok) toast.success('Resultado copiado.')
    else toast.error('Não foi possível copiar. Selecione o texto manualmente.')
  }

  async function handleShareImage(input: ShareCardInput, filename: string, title: string) {
    try {
      const blob = await generateShareCardBlob(input)
      const result = await shareOrDownloadCard(blob, filename, title)
      toast.success(result === 'shared' ? 'Imagem pronta para compartilhar.' : 'Imagem 1080x1350 baixada.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível gerar a imagem.')
    }
  }

  function openSaveScenario(defaultName: string, data: ScenarioDraft['data']) {
    setScenarioDraft({ name: defaultName, data })
  }

  function confirmScenario() {
    if (!scenarioDraft) return
    const scenario = saveScenario(user?.id, {
      ...scenarioDraft.data,
      name: scenarioDraft.name.trim() || 'Cenário sem nome',
    })
    setScenarios(loadScenarios(user?.id))
    setScenarioA((current) => current || scenario.id)
    setScenarioDraft(null)
    toast.success('Cenário salvo. Escolha dois para comparar.')
  }

  function deleteScenarioById(id: string) {
    setScenarios(removeScenario(user?.id, id))
    if (scenarioA === id) setScenarioA('')
    if (scenarioB === id) setScenarioB('')
  }

  async function createProjectFromFinancing() {
    setCreatingPlan(true)
    try {
      const target = toNumber(downPayment) > 0 ? toNumber(downPayment) : Math.max(1, toNumber(assetValue) * 0.2)
      const goal = await api.goals.create({
        title: 'Entrada do carro',
        description: 'Entrada criada a partir do Simulador de Financiamento.',
        targetAmount: target,
        savedAmount: 0,
        deadline: `${addMonths(currentMonth(), term)}-01`,
        status: 'active',
        monthlyContribution: Number((target / term).toFixed(2)),
        expectedAnnualRate: null,
        template: null,
        emergencyMonths: null,
      })
      await api.projects.create({
        title: 'Entrada do carro',
        description: 'Projeto criado a partir do Simulador de Financiamento, ligado à meta de entrada.',
        goalId: goal.id,
      })
      toast.success('Meta “Entrada do carro” e projeto criados.')
      navigate('/projetos')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível criar a meta e o projeto.')
    } finally {
      setCreatingPlan(false)
    }
  }

  async function createGoalFromInstallments() {
    setCreatingPlan(true)
    try {
      const n = Math.max(1, Math.round(toNumber(installments)))
      await api.goals.create({
        title: `Compra à vista: ${formatCurrency(comparison.cashWithDiscount)}`,
        description: 'Criada a partir do “Vale a pena parcelar?”.',
        targetAmount: comparison.cashWithDiscount,
        savedAmount: 0,
        deadline: `${addMonths(currentMonth(), n)}-01`,
        status: 'active',
        monthlyContribution: Number(comparison.installmentValue.toFixed(2)),
        expectedAnnualRate: null,
        template: null,
        emergencyMonths: null,
      })
      toast.success('Meta criada com o valor à vista e o aporte mensal das parcelas.')
      navigate('/metas')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível criar a meta.')
    } finally {
      setCreatingPlan(false)
    }
  }

  async function createGoalFromBuy() {
    setCreatingPlan(true)
    try {
      const n = Math.max(1, Math.round(toNumber(buyInstallments) || 1))
      await api.goals.create({
        title: `Compra planejada: ${formatCurrency(toNumber(buyAmount))}`,
        description: 'Criada a partir do “Posso comprar?”.',
        targetAmount: toNumber(buyAmount),
        savedAmount: 0,
        deadline: `${addMonths(currentMonth(), n)}-01`,
        status: 'active',
        monthlyContribution: Number(decision.installmentAmount.toFixed(2)),
        expectedAnnualRate: null,
        template: null,
        emergencyMonths: null,
      })
      toast.success('Meta criada com o valor do bem e o prazo da compra.')
      navigate('/metas')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível criar a meta.')
    } finally {
      setCreatingPlan(false)
    }
  }

  const scenarioAObj = scenarios.find((item) => item.id === scenarioA) ?? null
  const scenarioBObj = scenarios.find((item) => item.id === scenarioB) ?? null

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
              { value: 'value', label: 'Valor real' },
              { value: 'cenarios', label: 'Comparar cenários' },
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
                    <p className="text-[11px] text-ink-500">
                      {formatPercent((Math.pow(1 + item.result.cetAnnual / 100, 1 / 12) - 1) * 100, 2)} a.m.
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
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold">Em uma frase</h2>
                  {financingDirty ? <Badge tone="warning">Simulação não salva</Badge> : null}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink-700">{financingSentence}</p>
                <p className="mt-1 text-[11px] text-ink-500">
                  Ao salvar cenário ou virar meta, só os números do plano vão para a API — nada é enviado durante a
                  simulação.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => void handleCopy(financingText)}>
                  <Copy size={14} /> Copiar resultado
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleShareImage(financingCard, 'kalisto-financiamento.png', 'Financiamento no Kalisto')}
                >
                  <Share2 size={14} /> Compartilhar imagem
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    openSaveScenario(
                      `Financiamento ${formatCurrency(principal)} em ${term}x`,
                      {
                        type: 'financing',
                        monthly: method === 'price' ? price.installmentFirst : sac.installmentFirst,
                        total: selected.totalPaid,
                        interest: selected.totalInterest,
                        months: term,
                        realFuture: null,
                        note: `${method.toUpperCase()} · ${formatPercent(rate, 2)} a.a.`,
                      },
                    )
                  }
                >
                  <Save size={14} /> Salvar cenário
                </Button>
                <Button size="sm" onClick={() => void createProjectFromFinancing()} disabled={creatingPlan}>
                  <KanbanSquare size={14} /> {creatingPlan ? 'Criando…' : 'Virar meta + projeto'}
                </Button>
              </div>
            </div>
          </Card>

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
                  <Line type="monotone" dataKey="PRICE" stroke="#0e7c66" dot={false} strokeWidth={2} animationDuration={280} />
                  <Line type="monotone" dataKey="SAC" stroke="#e9c46a" dot={false} strokeWidth={2} animationDuration={280} />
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

              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => void handleCopy(installmentsText)}>
                  <Copy size={14} /> Copiar resultado
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    void handleShareImage(installmentsCard, 'kalisto-parcelar-ou-a-vista.png', 'Parcelar ou pagar à vista?')
                  }
                >
                  <Share2 size={14} /> Compartilhar imagem
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    openSaveScenario(
                      `${Math.max(1, Math.round(toNumber(installments)))}x de ${formatCurrency(toNumber(cashPrice))}`,
                      {
                        type: 'installments',
                        monthly: comparison.installmentValue,
                        total: toNumber(cashPrice),
                        interest: Math.abs(comparison.advantage),
                        months: Math.max(1, Math.round(toNumber(installments))),
                        realFuture: comparison.futureValueIfInvested,
                        note: parceladoBetter ? 'Parcelar leva vantagem' : 'À vista leva vantagem',
                      },
                    )
                  }
                >
                  <Save size={14} /> Salvar cenário
                </Button>
                <Button size="sm" onClick={() => void createGoalFromInstallments()} disabled={creatingPlan}>
                  <Target size={14} /> {creatingPlan ? 'Criando…' : 'Transformar em meta'}
                </Button>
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
                <p className="text-xs text-ink-500">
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
      ) : tab === 'buy' ? (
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
              <Badge tone={trafficState === 'green' ? 'success' : trafficState === 'yellow' ? 'warning' : trafficState === 'red' ? 'danger' : 'neutral'}>
                {trafficState === 'green' ? <CheckCircle2 size={11} /> : trafficState !== 'unknown' ? <AlertTriangle size={11} /> : null}
                {buyLabel}
              </Badge>
            </div>

            <div className="mt-3 flex items-center gap-3" role="img" aria-label={`Semáforo: ${buyLabel}`}>
              <div className="flex flex-col gap-1.5 rounded-xl border border-ink-300/70 bg-canvas p-2">
                {(
                  [
                    { key: 'red', color: 'bg-red-500', label: 'Melhor não agora' },
                    { key: 'yellow', color: 'bg-amber-400', label: 'Dá, mas aperta' },
                    { key: 'green', color: 'bg-emerald-500', label: 'Cabe tranquilo' },
                  ] as const
                ).map((light) => (
                  <span
                    key={light.key}
                    title={light.label}
                    className={`h-4 w-4 rounded-full transition-opacity ${light.color} ${
                      trafficState === light.key ? 'opacity-100 ring-2 ring-ink-900/30' : 'opacity-20'
                    }`}
                  />
                ))}
              </div>
              <p className="text-sm leading-relaxed text-ink-600">{buyMessage}</p>
            </div>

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
                  tone={trafficState === 'green' ? 'brand' : trafficState === 'yellow' ? 'accent' : 'danger'}
                  className="mt-4"
                />
                <p className="mt-2 text-xs text-ink-500">
                  Impacto no orçamento deste mês: a parcela de {formatCurrency(decision.installmentAmount)} compromete{' '}
                  {formatPercent(decision.share * 100, 0)} da sua sobra típica. A compra inteira equivale a{' '}
                  {formatNumber(decision.monthsOfSaving, 1)} {decision.monthsOfSaving === 1 ? 'mês' : 'meses'} de sobra.
                </p>
              </>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => void handleCopy(buyText)}>
                <Copy size={14} /> Copiar resultado
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleShareImage(buyCard, 'kalisto-posso-comprar.png', 'Posso comprar?')}
              >
                <Share2 size={14} /> Compartilhar imagem
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  openSaveScenario(
                    `Compra ${formatCurrency(toNumber(buyAmount))} em ${Math.max(1, Math.round(toNumber(buyInstallments)))}x`,
                    {
                      type: 'buy',
                      monthly: decision.installmentAmount,
                      total: toNumber(buyAmount),
                      interest: 0,
                      months: Math.max(1, Math.round(toNumber(buyInstallments))),
                      realFuture: null,
                      note: `${buyLabel} · ${decision.hasData ? formatPercent(decision.share * 100, 0) : 'sem histórico'} da sobra`,
                    },
                  )
                }
              >
                <Save size={14} /> Salvar cenário
              </Button>
              <Button size="sm" onClick={() => void createGoalFromBuy()} disabled={creatingPlan}>
                <Target size={14} /> {creatingPlan ? 'Criando…' : 'Transformar em meta'}
              </Button>
            </div>
            <div className="mt-3">
              <Link to="/metas" className="text-xs font-medium text-brand-700 hover:underline">
                Ver como isso afeta suas metas →
              </Link>
            </div>
          </Card>
        </div>
      ) : tab === 'value' ? (
        <div className="space-y-4">
          <Segmented
            value={valueMode}
            onChange={setValueMode}
            options={[
              { value: 'installments', label: 'Tenho as parcelas' },
              { value: 'price', label: 'Tenho o preço' },
            ]}
          />

          {valueMode === 'installments' ? (
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="p-5 lg:col-span-1">
                <div className="flex items-center gap-2">
                  <TrendingDown size={18} className="text-brand-600" />
                  <h2 className="text-base font-semibold">A proposta do financiamento</h2>
                </div>

                <div className="mt-4 space-y-4">
                  <Field label="Entrada (R$)">
                    <Input
                      inputMode="decimal"
                      value={downPaymentValue}
                      onChange={(event) => setDownPaymentValue(event.target.value)}
                    />
                  </Field>
                  <Field label="Número de parcelas">
                    <Input
                      inputMode="numeric"
                      value={installmentCount}
                      onChange={(event) => setInstallmentCount(event.target.value)}
                    />
                  </Field>
                  <Field label="Valor de cada parcela (R$)">
                    <Input
                      inputMode="decimal"
                      value={installmentValue}
                      onChange={(event) => setInstallmentValue(event.target.value)}
                    />
                  </Field>

                  <Field
                    label="Tipo de juros"
                    hint="Compostos (parcela fixa) é o mais comum em crédito de cooperativa."
                  >
                    <Segmented
                      value={loanSystem}
                      onChange={setLoanSystem}
                      options={[
                        { value: 'none', label: 'Sem juros' },
                        { value: 'simple', label: 'Simples' },
                        { value: 'compound', label: 'Compostos' },
                      ]}
                    />
                  </Field>

                  {loanSystem !== 'none' ? (
                    <Field label="Taxa de juros (% ao mês)" hint="A taxa nominal do contrato.">
                      <Input
                        inputMode="decimal"
                        value={loanRate}
                        onChange={(event) => setLoanRate(event.target.value)}
                      />
                    </Field>
                  ) : null}

                  <div className="rounded-lg bg-canvas p-3.5">
                    <p className="text-xs font-medium text-ink-700">Juros + taxas</p>
                    <p className="mt-0.5 text-[11px] text-ink-500">
                      Some TAC, IOF, seguro, registro e outras tarifas do contrato.
                    </p>

                    <div className="mt-3 space-y-3">
                      <Field label="Taxas e tarifas (R$)">
                        <Input
                          inputMode="decimal"
                          value={loanFees}
                          onChange={(event) => setLoanFees(event.target.value)}
                        />
                      </Field>
                      <Field
                        label="Onde entram as taxas?"
                        hint="Financiadas entram nas parcelas; na entrada saem do bolso agora."
                      >
                        <Segmented
                          value={feesFinanced ? 'financed' : 'upfront'}
                          onChange={(value) => setFeesFinanced(value === 'financed')}
                          options={[
                            { value: 'financed', label: 'Financiadas' },
                            { value: 'upfront', label: 'Na entrada' },
                          ]}
                        />
                      </Field>
                    </div>
                  </div>

                  <Field label="Preço à vista pedido (opcional)" hint="Compara com o valor real calculado.">
                    <Input
                      inputMode="decimal"
                      value={listPrice}
                      onChange={(event) => setListPrice(event.target.value)}
                      placeholder="Ex.: 4.500,00"
                    />
                  </Field>
                </div>
              </Card>

              <Card className="p-5 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold">Quanto isso realmente custa</h2>
                  {cetMonthly === null ? (
                    <Badge tone="neutral">Ajuste os dados</Badge>
                  ) : (
                    <Badge tone={cetMonthly > 1.5 ? 'warning' : 'success'}>
                      CET de {formatPercent(cetMonthly, 2)} ao mês
                    </Badge>
                  )}
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="min-w-0 rounded-lg bg-surface/80 p-3.5">
                    <p className="text-xs text-ink-500">
                      {hasCashPrice ? 'Preço à vista (valor real)' : 'Valor real do produto'}
                    </p>
                    <p className="text-lg font-semibold tabular-nums">{formatCurrency(productValue)}</p>
                    <p className="mt-0.5 text-[11px] text-ink-500">
                      {hasCashPrice ? 'o que a loja pede hoje' : 'o que as parcelas representam à vista'}
                    </p>
                  </div>
                  <div className="min-w-0 rounded-lg bg-surface/80 p-3.5">
                    <p className="text-xs text-ink-500">Total pago</p>
                    <p className="text-lg font-semibold tabular-nums">{formatCurrency(loan.totalPaid)}</p>
                    <p className="mt-0.5 text-[11px] text-ink-500">entrada + parcelas + taxas</p>
                  </div>
                  <div className="min-w-0 rounded-lg bg-surface/80 p-3.5">
                    <p className="text-xs text-ink-500">Custo do financiamento</p>
                    <p
                      className={`text-lg font-semibold tabular-nums ${
                        totalCost > 0 ? 'text-red-600' : 'text-brand-700'
                      }`}
                    >
                      {formatCurrency(totalCost)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-500">total pago − valor real</p>
                  </div>
                </div>

                <div className="mt-4 space-y-2 text-sm text-ink-600">
                  {hasCashPrice && cashListPrice !== null && overCashAmount !== null && overCashPercent !== null ? (
                    <>
                      <p>
                        A loja pede <strong className="text-ink-800">{formatCurrency(cashListPrice)}</strong> à
                        vista. As {Math.max(1, Math.round(toNumber(installmentCount) || 1))} parcelas de{' '}
                        {formatCurrency(toNumber(installmentValue))} somam{' '}
                        <strong className="text-ink-800">{formatCurrency(loan.totalPaid)}</strong> —{' '}
                        <strong className={overCashAmount > 0 ? 'text-red-600' : 'text-brand-700'}>
                          {formatCurrency(Math.abs(overCashAmount))} ({formatPercent(Math.abs(overCashPercent), 1)})
                        </strong>{' '}
                        {overCashAmount > 0 ? 'acima' : 'abaixo'} do à vista.
                      </p>
                      {impliedGap !== null ? (
                        <p>
                          Pelo sistema <strong className="text-ink-800">{systemText}</strong>, o valor implícito
                          nas parcelas é{' '}
                          <strong className="text-ink-800">{formatCurrency(loan.productValue)}</strong>
                          {Math.abs(impliedGap) < 0.01
                            ? ' — bate com o preço à vista.'
                            : impliedGap > 0
                              ? ` — ${formatCurrency(impliedGap)} acima do preço à vista.`
                              : ` — ${formatCurrency(Math.abs(impliedGap))} abaixo do preço à vista.`}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <p>
                        <strong className="text-ink-800">{systemText}</strong>: as{' '}
                        {Math.max(1, Math.round(toNumber(installmentCount) || 1))} parcelas de{' '}
                        {formatCurrency(toNumber(installmentValue))} equivalem a um produto de{' '}
                        <strong className="text-ink-800">{formatCurrency(loan.productValue)}</strong>.
                      </p>
                      <p>
                        Se a loja pedir menos que{' '}
                        <strong className="text-ink-800">{formatCurrency(loan.productValue)}</strong> à vista, o à
                        vista vale mais a pena.
                      </p>
                    </>
                  )}

                  {cetMonthly !== null && cetAnnual !== null ? (
                    <p>
                      O custo efetivo total (CET) é de{' '}
                      <strong className="text-ink-800">{formatPercent(cetMonthly, 2)} ao mês</strong>{' '}
                      ({formatPercent(cetAnnual, 1)} ao ano)
                      {hasCashPrice ? ', comparando as parcelas com o preço à vista' : ''}
                      {loan.fees > 0
                        ? `, já incluindo ${formatCurrency(loan.fees)} em taxas.`
                        : ', sem taxas adicionais.'}
                    </p>
                  ) : (
                    <p className="text-ink-500">
                      Revise as taxas: elas não podem ser maiores que o valor financiado.
                    </p>
                  )}

                  {loanSystem === 'none' && hasCashPrice && cetMonthly !== null && cetMonthly > 0.005 ? (
                    <p className="text-xs text-ink-500">
                      Apesar do “sem juros”, o preço à vista revela um custo real de{' '}
                      {formatPercent(cetMonthly, 2)} ao mês.
                    </p>
                  ) : null}

                  <p className="text-xs text-ink-500">
                    O CET é sempre em juros compostos e usa o valor efetivamente recebido. Por isso pode ser maior
                    que a taxa nominal — quanto mais alto, mais caro o financiamento.
                  </p>
                </div>

                {overCashPercent !== null && overCashPercent > 10 ? (
                  <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                    Acima de 10% de acréscimo, costuma valer mais juntar o dinheiro e negociar desconto à vista.
                  </p>
                ) : null}
              </Card>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="p-5 lg:col-span-1">
                <div className="flex items-center gap-2">
                  <Percent size={18} className="text-brand-600" />
                  <h2 className="text-base font-semibold">A oferta da loja</h2>
                </div>

                <div className="mt-4 space-y-4">
                  <Field label="Preço à vista (R$)">
                    <Input
                      inputMode="decimal"
                      value={realPrice}
                      onChange={(event) => setRealPrice(event.target.value)}
                    />
                  </Field>
                  <Field label="Entrada (R$)">
                    <Input
                      inputMode="decimal"
                      value={realDownPayment}
                      onChange={(event) => setRealDownPayment(event.target.value)}
                    />
                  </Field>
                  <Field label="Número de parcelas">
                    <Input
                      inputMode="numeric"
                      value={realMonths}
                      onChange={(event) => setRealMonths(event.target.value)}
                    />
                  </Field>
                  <Field label="Juros ao mês (%)" hint="É a taxa que o parcelamento vai usar.">
                    <Input
                      inputMode="decimal"
                      value={realRate}
                      onChange={(event) => setRealRate(event.target.value)}
                    />
                  </Field>
                </div>

                <div className="mt-4 rounded-lg bg-canvas p-3 text-[11px] leading-relaxed text-ink-500">
                  Valor financiado:{' '}
                  <strong className="text-ink-700">
                    {formatCurrency(Math.max(0, toNumber(realPrice) - toNumber(realDownPayment)))}
                  </strong>
                </div>
              </Card>

              <Card className="min-w-0 p-5 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold">Quanto custa em cada sistema</h2>
                  <Badge tone="neutral">à vista: {formatCurrency(toNumber(realPrice))}</Badge>
                </div>

                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead>
                      <tr className="border-b border-ink-300/60 text-left text-xs uppercase tracking-wide text-ink-500">
                        <th className="py-2 font-medium">Sistema</th>
                        <th className="py-2 text-right font-medium">Parcela</th>
                        <th className="py-2 text-right font-medium">Total pago</th>
                        <th className="py-2 text-right font-medium">Juros</th>
                      </tr>
                    </thead>
                    <tbody>
                      {systems.map((system) => {
                        const fixed = Math.abs(system.firstInstallment - system.lastInstallment) < 0.01
                        const cheapest = system.system === cheapestSystem.system
                        return (
                          <tr key={system.system} className="border-b border-ink-300/30 last:border-0">
                            <td className="py-2.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={cheapest ? 'font-medium text-ink-800' : 'text-ink-700'}>
                                  {system.label}
                                </span>
                                {cheapest ? <Badge tone="success">menor custo</Badge> : null}
                              </div>
                            </td>
                            <td className="py-2.5 text-right tabular-nums">
                              {formatCurrency(system.firstInstallment)}
                              {fixed ? null : (
                                <span className="block text-[11px] text-ink-500">
                                  até {formatCurrency(system.lastInstallment)}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 text-right font-medium tabular-nums">
                              {formatCurrency(system.totalPaid)}
                            </td>
                            <td className="py-2.5 text-right tabular-nums text-ink-600">
                              {system.totalInterest > 0 ? formatCurrency(system.totalInterest) : '—'}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mt-3 space-y-2 text-xs text-ink-500">
                  <p>
                    A parcela mostrada é a primeira; no <strong className="text-ink-700">SAC</strong> ela cai a cada mês.
                    No <strong className="text-ink-700">PRICE</strong> fica fixa e o total costuma ficar entre o SAC e os
                    juros simples.
                  </p>
                  <p>
                    Diferença entre o menor e o maior total:{' '}
                    <strong className="text-ink-700">
                      {formatCurrency(
                        Math.max(...systems.map((item) => item.totalPaid)) -
                          Math.min(...systems.map((item) => item.totalPaid)),
                      )}
                    </strong>
                    .
                  </p>
                  <p>
                    Para incluir TAC, IOF, seguro e outras tarifas e ver o CET, use{' '}
                    <strong className="text-ink-700">“Tenho as parcelas”</strong>.
                  </p>
                </div>
              </Card>
            </div>
          )}

          <Card className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-ink-500">
                Simulação no navegador. Ao salvar cenário, só os números do resultado vão para o armazenamento local.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => void handleCopy(valueText)}>
                  <Copy size={14} /> Copiar resultado
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleShareImage(valueCard, 'kalisto-valor-real.png', 'Valor real no Kalisto')}
                >
                  <Share2 size={14} /> Compartilhar imagem
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    openSaveScenario(
                      `Valor real ${formatCurrency(valueMode === 'installments' ? productValue : toNumber(realPrice))}`,
                      {
                        type: 'value',
                        monthly: valueMonthly,
                        total: valueTotal,
                        interest: valueInterest,
                        months: valueMonths,
                        realFuture: null,
                        note: valueMode === 'installments' && cetMonthly !== null ? `CET ${formatPercent(cetMonthly, 2)} a.m.` : 'Preço x parcelas',
                      },
                    )
                  }
                >
                  <Save size={14} /> Salvar cenário
                </Button>
              </div>
            </div>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <ArrowUpDown size={18} className="text-brand-600" />
              <h2 className="text-base font-semibold">Comparador de cenários: A x B</h2>
            </div>
            <p className="mt-1 text-sm text-ink-500">
              Salve simulações com nome e compare duas lado a lado: parcela/aporte, custo total, juros, tempo e valor real
              futuro. Os cenários ficam salvos apenas neste navegador.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => setTab('financing')}>
                Ir para Financiamento
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setTab('installments')}>
                Ir para Parcelar x à vista
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setTab('buy')}>
                Ir para Posso comprar?
              </Button>
              <Link to="/projecoes" className="text-xs font-medium text-brand-700 underline">
                Projeções →
              </Link>
            </div>
          </Card>

          {scenarios.length === 0 ? (
            <EmptyState
              icon={<ArrowUpDown size={22} />}
              title="Nenhum cenário salvo ainda"
              description="Simule algo e clique em “Salvar cenário” para comparar duas decisões aqui."
              action={
                <Button size="sm" onClick={() => setTab('financing')}>
                  <Calculator size={14} /> Abrir Financiamento
                </Button>
              }
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {scenarios.map((scenario) => {
                const isA = scenarioA === scenario.id
                const isB = scenarioB === scenario.id
                return (
                  <Card key={scenario.id} className={`p-4 ${isA ? 'ring-2 ring-brand-500/40' : isB ? 'ring-2 ring-accent-400/60' : ''}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone="neutral">{SCENARIO_TYPE_LABELS[scenario.type]}</Badge>
                          {isA ? <Badge tone="brand">A</Badge> : null}
                          {isB ? <Badge tone="accent">B</Badge> : null}
                        </div>
                        <p className="mt-1 truncate font-medium text-ink-800">{scenario.name}</p>
                        {scenario.note ? <p className="text-xs text-ink-500">{scenario.note}</p> : null}
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => deleteScenarioById(scenario.id)} aria-label="Remover cenário">
                        <Trash2 size={15} className="text-red-500" />
                      </Button>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-ink-600">
                      <span>Parcela/aporte: <strong className="tabular-nums text-ink-800">{formatCurrency(scenario.monthly)}</strong></span>
                      <span>Total: <strong className="tabular-nums text-ink-800">{formatCurrency(scenario.total)}</strong></span>
                      <span>Juros/custo: <strong className="tabular-nums text-ink-800">{formatCurrency(scenario.interest)}</strong></span>
                      <span>Tempo: <strong className="text-ink-800">{scenario.months} meses</strong></span>
                      {scenario.realFuture !== null ? (
                        <span className="col-span-2">Valor real futuro: <strong className="tabular-nums text-ink-800">{formatCurrency(scenario.realFuture)}</strong></span>
                      ) : null}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant={isA ? 'primary' : 'secondary'}
                        onClick={() => setScenarioA(isA ? '' : scenario.id)}
                      >
                        {isA ? 'Cenário A ✓' : 'Usar como A'}
                      </Button>
                      <Button
                        size="sm"
                        variant={isB ? 'primary' : 'secondary'}
                        onClick={() => setScenarioB(isB ? '' : scenario.id)}
                      >
                        {isB ? 'Cenário B ✓' : 'Usar como B'}
                      </Button>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}

          {scenarioAObj && scenarioBObj ? (
            <Card className="overflow-x-auto p-5">
              <h2 className="text-base font-semibold">Comparação: A x B</h2>
              <table className="mt-3 w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b border-ink-300/60 text-left text-xs uppercase tracking-wide text-ink-500">
                    <th className="py-2 font-medium">Indicador</th>
                    <th className="py-2 text-right font-medium">A · {scenarioAObj.name}</th>
                    <th className="py-2 text-right font-medium">B · {scenarioBObj.name}</th>
                    <th className="py-2 text-right font-medium">B − A</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-300/30">
                  {(
                    [
                      { label: 'Parcela / aporte', key: 'monthly' as const, money: true },
                      { label: 'Custo total', key: 'total' as const, money: true },
                      { label: 'Juros / custo', key: 'interest' as const, money: true },
                      { label: 'Tempo', key: 'months' as const, money: false },
                    ] as const
                  ).map((row) => {
                    const valueA = scenarioAObj[row.key]
                    const valueB = scenarioBObj[row.key]
                    const diff = valueB - valueA
                    return (
                      <tr key={row.key}>
                        <td className="py-2.5 text-ink-600">{row.label}</td>
                        <td className="py-2.5 text-right tabular-nums text-ink-800">
                          {row.money ? formatCurrency(valueA) : `${valueA} meses`}
                        </td>
                        <td className="py-2.5 text-right tabular-nums font-medium text-ink-800">
                          {row.money ? formatCurrency(valueB) : `${valueB} meses`}
                        </td>
                        <td className={`py-2.5 text-right tabular-nums ${diff <= 0 ? 'text-brand-700' : 'text-red-600'}`}>
                          {diff > 0 ? '+' : ''}
                          {row.money ? formatCurrency(diff) : `${diff} meses`}
                        </td>
                      </tr>
                    )
                  })}
                  <tr>
                    <td className="py-2.5 text-ink-600">Valor real futuro</td>
                    <td className="py-2.5 text-right tabular-nums text-ink-800">
                      {scenarioAObj.realFuture !== null ? formatCurrency(scenarioAObj.realFuture) : '—'}
                    </td>
                    <td className="py-2.5 text-right tabular-nums font-medium text-ink-800">
                      {scenarioBObj.realFuture !== null ? formatCurrency(scenarioBObj.realFuture) : '—'}
                    </td>
                    <td className="py-2.5 text-right tabular-nums text-ink-500">
                      {scenarioAObj.realFuture !== null && scenarioBObj.realFuture !== null
                        ? `${scenarioBObj.realFuture - scenarioAObj.realFuture > 0 ? '+' : ''}${formatCurrency(scenarioBObj.realFuture - scenarioAObj.realFuture)}`
                        : '—'}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-3 text-[11px] leading-relaxed text-ink-500">
                Valores menores em parcela, custo total e juros costumam ser mais leves para o mês. Para valor real futuro,
                maior é melhor. As simulações usam taxas constantes e não prometem rendimento.
              </p>
            </Card>
          ) : scenarios.length >= 2 ? (
            <p className="text-center text-sm text-ink-500">Escolha um cenário como A e outro como B para comparar.</p>
          ) : null}
        </div>
      )}

      <Modal
        open={Boolean(scenarioDraft)}
        onClose={() => setScenarioDraft(null)}
        title="Salvar cenário"
        description="Dê um nome para comparar depois, na aba “Comparar cenários”. Fica salvo só neste navegador."
        footer={
          <>
            <Button variant="secondary" onClick={() => setScenarioDraft(null)}>
              Cancelar
            </Button>
            <Button onClick={confirmScenario}>
              <Save size={14} /> Salvar cenário
            </Button>
          </>
        }
      >
        {scenarioDraft ? (
          <Field label="Nome do cenário" htmlFor="scenario-name">
            <Input
              id="scenario-name"
              value={scenarioDraft.name}
              onChange={(event) => setScenarioDraft({ ...scenarioDraft, name: event.target.value })}
              placeholder="Ex.: Carro novo — plano A"
              autoFocus
            />
          </Field>
        ) : null}
      </Modal>

      <div className="flex items-center gap-2 text-[11px] text-ink-500">
        <Calculator size={13} />
        Todos os cálculos acontecem no navegador, usando as taxas que você informar.
      </div>
    </div>
  )
}
