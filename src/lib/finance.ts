import type { Budget, Bucket, Category, Goal, Transaction } from '@/types'

export type FinancingMethod = 'price' | 'sac'

export interface ScheduleRow {
  month: number
  installment: number
  interest: number
  amortization: number
  balance: number
}

export interface FinancingInput {
  principal: number
  annualRate: number
  months: number
  method: FinancingMethod
  upfrontFees?: number
  monthlyFees?: number
}

export interface FinancingResult {
  method: FinancingMethod
  installmentFirst: number
  installmentLast: number
  totalPaid: number
  totalInterest: number
  totalFees: number
  cetAnnual: number
  schedule: ScheduleRow[]
}

export function annualToMonthlyRate(annualPercent: number): number {
  return (Math.pow(1 + annualPercent / 100, 1 / 12) - 1) * 100
}

export function monthlyToAnnualRate(monthlyPercent: number): number {
  return (Math.pow(1 + monthlyPercent / 100, 12) - 1) * 100
}

/** Tabela PRICE: parcelas fixas. */
export function priceSchedule(principal: number, monthlyRatePercent: number, months: number): ScheduleRow[] {
  const rate = monthlyRatePercent / 100
  const factor = Math.pow(1 + rate, months)
  const installment = rate === 0 ? principal / months : (principal * rate * factor) / (factor - 1)
  let balance = principal
  const rows: ScheduleRow[] = []

  for (let month = 1; month <= months; month += 1) {
    const interest = balance * rate
    const amortization = installment - interest
    balance = Math.max(0, balance - amortization)
    rows.push({ month, installment, interest, amortization, balance })
  }

  return rows
}

/** Tabela SAC: amortização constante e parcelas decrescentes. */
export function sacSchedule(principal: number, monthlyRatePercent: number, months: number): ScheduleRow[] {
  const rate = monthlyRatePercent / 100
  const amortization = principal / months
  let balance = principal
  const rows: ScheduleRow[] = []

  for (let month = 1; month <= months; month += 1) {
    const interest = balance * rate
    const installment = amortization + interest
    balance = Math.max(0, balance - amortization)
    rows.push({ month, installment, interest, amortization, balance })
  }

  return rows
}

function irr(cashFlows: number[]): number {
  let low = -0.9999
  let high = 9.9999

  const npv = (rate: number) =>
    cashFlows.reduce((total, flow, index) => total + flow / Math.pow(1 + rate, index), 0)

  if (npv(low) * npv(high) > 0) return NaN

  for (let iteration = 0; iteration < 200; iteration += 1) {
    const middle = (low + high) / 2
    const value = npv(middle)
    if (Math.abs(value) < 0.000001) return middle
    if (npv(low) * value <= 0) high = middle
    else low = middle
  }

  return (low + high) / 2
}

export function computeFinancing(input: FinancingInput): FinancingResult {
  const months = Math.max(1, Math.round(input.months))
  const monthlyRate = annualToMonthlyRate(input.annualRate)
  const upfrontFees = input.upfrontFees ?? 0
  const monthlyFees = input.monthlyFees ?? 0

  const schedule =
    input.method === 'price'
      ? priceSchedule(input.principal, monthlyRate, months)
      : sacSchedule(input.principal, monthlyRate, months)

  const totalInstallments = schedule.reduce((total, row) => total + row.installment, 0)
  const totalInterest = schedule.reduce((total, row) => total + row.interest, 0)
  const totalFees = upfrontFees + monthlyFees * months

  const cashFlows = [input.principal - upfrontFees]
  for (let index = 0; index < schedule.length; index += 1) {
    cashFlows.push(-((schedule[index]?.installment ?? 0) + monthlyFees))
  }

  const monthlyIrr = irr(cashFlows)
  const cetAnnual = Number.isFinite(monthlyIrr) ? monthlyToAnnualRate(monthlyIrr * 100) : 0

  return {
    method: input.method,
    installmentFirst: schedule[0]?.installment ?? 0,
    installmentLast: schedule[schedule.length - 1]?.installment ?? 0,
    totalPaid: totalInstallments + totalFees,
    totalInterest,
    totalFees,
    cetAnnual,
    schedule,
  }
}

export interface ProjectionInput {
  initial: number
  monthlyContribution: number
  annualRate: number
  months: number
}

export interface ProjectionPoint {
  month: number
  balance: number
  contributed: number
  interest: number
}

export function projectSeries(input: ProjectionInput): ProjectionPoint[] {
  const rate = annualToMonthlyRate(input.annualRate) / 100
  let balance = input.initial
  let contributed = input.initial
  const points: ProjectionPoint[] = [{ month: 0, balance, contributed, interest: 0 }]

  for (let month = 1; month <= input.months; month += 1) {
    balance = balance * (1 + rate) + input.monthlyContribution
    contributed += input.monthlyContribution
    points.push({ month, balance, contributed, interest: balance - contributed })
  }

  return points
}

/** Corrige um valor nominal pela inflação acumulada no período. */
export function inflationAdjusted(nominal: number, annualInflationPercent: number, months: number): number {
  const factor = Math.pow(1 + annualInflationPercent / 100, months / 12)
  return nominal / factor
}

/** Acumula uma série mensal (ex.: IPCA do BCB) em percentual anual. */
export function annualFromMonthlySeries(series: Array<{ value: number }>): number | null {
  if (series.length === 0) return null
  const factor = series.reduce((total, point) => total * (1 + point.value / 100), 1)
  return (factor - 1) * 100
}

export interface CashVsInstallmentsInput {
  cashPrice: number
  discountPercent: number
  installments: number
  annualRate: number
}

export interface CashVsInstallmentsResult {
  cashWithDiscount: number
  installmentValue: number
  presentValueInstallments: number
  futureValueIfInvested: number
  advantage: number
  better: 'cash' | 'installments'
}

/**
 * Compara pagar à vista (com desconto) versus parcelar sem juros e manter o
 * dinheiro rendendo à taxa informada (Selic/CDI).
 */
export function compareCashVsInstallments(input: CashVsInstallmentsInput): CashVsInstallmentsResult {
  const installments = Math.max(1, Math.round(input.installments))
  const cashWithDiscount = input.cashPrice * (1 - input.discountPercent / 100)
  const installmentValue = input.cashPrice / installments
  const monthlyRate = annualToMonthlyRate(input.annualRate) / 100

  // Valor presente da série de parcelas, descontada à taxa de investimento.
  let presentValueInstallments = 0
  for (let month = 1; month <= installments; month += 1) {
    presentValueInstallments += installmentValue / Math.pow(1 + monthlyRate, month)
  }

  // Quanto o valor à vista economizado renderia (em valor presente) ao parcelar.
  const advantage = cashWithDiscount - presentValueInstallments

  return {
    cashWithDiscount,
    installmentValue,
    presentValueInstallments,
    futureValueIfInvested: Math.max(0, advantage) * Math.pow(1 + monthlyRate, installments),
    advantage,
    better: advantage > 0 ? 'installments' : 'cash',
  }
}

export interface MonthSummary {
  income: number
  expense: number
  balance: number
  pendingIncome: number
  pendingExpense: number
  paidCount: number
  pendingCount: number
}

export function summarize(transactions: Transaction[]): MonthSummary {
  let income = 0
  let expense = 0
  let pendingIncome = 0
  let pendingExpense = 0
  let paidCount = 0
  let pendingCount = 0

  for (const transaction of transactions) {
    if (transaction.status === 'paid') {
      paidCount += 1
      if (transaction.type === 'income') income += transaction.amount
      else expense += transaction.amount
    } else {
      pendingCount += 1
      if (transaction.type === 'income') pendingIncome += transaction.amount
      else pendingExpense += transaction.amount
    }
  }

  return {
    income,
    expense,
    balance: income - expense,
    pendingIncome,
    pendingExpense,
    paidCount,
    pendingCount,
  }
}

export interface CategorySlice {
  categoryId: string
  name: string
  color: string
  value: number
  share: number
}

export function expensesByCategory(transactions: Transaction[], categories: Category[]): CategorySlice[] {
  const colorById = new Map(categories.map((category) => [category.id, category.color]))
  const totals = new Map<string, { name: string; value: number; color: string }>()

  for (const transaction of transactions) {
    if (transaction.type !== 'expense' || transaction.status !== 'paid') continue
    const current = totals.get(transaction.categoryId)
    totals.set(transaction.categoryId, {
      name: transaction.categoryName,
      value: (current?.value ?? 0) + transaction.amount,
      color: current?.color ?? colorById.get(transaction.categoryId) ?? '#94a3b8',
    })
  }

  const total = [...totals.values()].reduce((sum, item) => sum + item.value, 0)

  return [...totals.entries()]
    .map(([categoryId, item]) => ({
      categoryId,
      name: item.name,
      color: item.color,
      value: item.value,
      share: total > 0 ? (item.value / total) * 100 : 0,
    }))
    .sort((a, b) => b.value - a.value)
}

export interface BucketSummary {
  bucket: Bucket
  label: string
  target: number
  amount: number
  percentOfIncome: number
}

export function bucketSummary(
  transactions: Transaction[],
  categories: Category[],
): { buckets: BucketSummary[]; income: number; totalExpense: number } {
  const bucketByCategory = new Map(categories.map((category) => [category.id, category.bucket]))
  const totals: Record<Bucket, number> = { needs: 0, wants: 0, savings: 0 }
  let income = 0
  let totalExpense = 0

  for (const transaction of transactions) {
    if (transaction.status !== 'paid') continue
    if (transaction.type === 'income') {
      income += transaction.amount
      continue
    }
    totalExpense += transaction.amount
    const bucket = bucketByCategory.get(transaction.categoryId) ?? 'wants'
    totals[bucket] += transaction.amount
  }

  const base = income > 0 ? income : totalExpense

  const buckets: BucketSummary[] = (
    [
      { bucket: 'needs', label: 'Necessidades', target: 50, amount: totals.needs, percentOfIncome: 0 },
      { bucket: 'wants', label: 'Desejos', target: 30, amount: totals.wants, percentOfIncome: 0 },
      { bucket: 'savings', label: 'Poupança e dívidas', target: 20, amount: totals.savings, percentOfIncome: 0 },
    ] satisfies BucketSummary[]
  ).map((item) => ({
    ...item,
    percentOfIncome: base > 0 ? (item.amount / base) * 100 : 0,
  }))

  return { buckets, income, totalExpense }
}

export interface BudgetProgress extends Budget {
  spent: number
  percent: number
  level: 'ok' | 'warning' | 'danger'
}

export function budgetProgress(budgets: Budget[], transactions: Transaction[]): BudgetProgress[] {
  const spentByCategory = new Map<string, number>()
  for (const transaction of transactions) {
    if (transaction.type !== 'expense') continue
    spentByCategory.set(
      transaction.categoryId,
      (spentByCategory.get(transaction.categoryId) ?? 0) + transaction.amount,
    )
  }

  return budgets
    .map((budget) => {
      const spent = spentByCategory.get(budget.categoryId) ?? 0
      const percent = budget.limitAmount > 0 ? (spent / budget.limitAmount) * 100 : 0
      const level: BudgetProgress['level'] = percent >= 100 ? 'danger' : percent >= 80 ? 'warning' : 'ok'
      return { ...budget, spent, percent, level }
    })
    .sort((a, b) => b.percent - a.percent)
}

export interface MonthlyPoint {
  month: string
  income: number
  expense: number
  balance: number
}

export function monthlySeries(transactions: Transaction[]): MonthlyPoint[] {
  const map = new Map<string, MonthlyPoint>()

  for (const transaction of transactions) {
    if (transaction.status !== 'paid') continue
    const month = transaction.date.slice(0, 7)
    const point = map.get(month) ?? { month, income: 0, expense: 0, balance: 0 }
    if (transaction.type === 'income') point.income += transaction.amount
    else point.expense += transaction.amount
    point.balance = point.income - point.expense
    map.set(month, point)
  }

  return [...map.values()].sort((a, b) => a.month.localeCompare(b.month))
}

export function goalProgress(goal: Goal): number {
  if (goal.targetAmount <= 0) return 0
  return Math.min(100, (goal.savedAmount / goal.targetAmount) * 100)
}

export interface PurchaseDecisionInput {
  amount: number
  installments: number
  /** Sobra do mês corrente já descontando as contas pendentes. */
  monthlyFree: number
  /** Média de sobra dos últimos meses (0 quando ainda não há histórico). */
  typicalFree: number
}

export interface PurchaseDecisionResult {
  installmentAmount: number
  baseFree: number
  /** Parcela ÷ sobra típica. */
  share: number
  /** Quantos meses de sobra a compra custa. */
  monthsOfSaving: number
  level: 'ok' | 'tight' | 'risky' | 'no'
  hasData: boolean
}

/**
 * "Posso comprar?" — compara a parcela com a sobra típica do usuário.
 * Nada é enviado ao servidor: é só matemática sobre o histórico já carregado.
 */
export function purchaseDecision(input: PurchaseDecisionInput): PurchaseDecisionResult {
  const amount = Math.max(0, input.amount)
  const installments = Math.max(1, Math.round(input.installments || 1))
  const installmentAmount = amount / installments
  const baseFree = input.typicalFree > 0 ? input.typicalFree : Math.max(0, input.monthlyFree)
  const hasData = baseFree > 0
  const share = hasData ? installmentAmount / baseFree : 0
  const monthsOfSaving = hasData ? amount / baseFree : 0

  let level: PurchaseDecisionResult['level'] = 'no'
  if (amount === 0) level = 'ok'
  else if (hasData && share <= 0.3) level = 'ok'
  else if (hasData && share <= 0.6) level = 'tight'
  else if (hasData && share <= 1) level = 'risky'

  return { installmentAmount, baseFree, share, monthsOfSaving, level, hasData }
}

export function monthlyRateForMonths(annualPercent: number, months: number): number {
  const monthly = annualToMonthlyRate(annualPercent) / 100
  return (Math.pow(1 + monthly, months) - 1) * 100
}

/**
 * Aporte mensal necessário para chegar a um alvo em `months` meses,
 * considerando o valor inicial e uma taxa anual composta.
 */
export function requiredMonthlyContribution(input: {
  target: number
  initial?: number
  annualRatePercent: number
  months: number
}): number {
  const months = Math.max(1, Math.round(input.months))
  const initial = Math.max(0, input.initial ?? 0)
  const monthlyRate = annualToMonthlyRate(input.annualRatePercent) / 100
  const factor = Math.pow(1 + monthlyRate, months)
  const futureInitial = initial * factor
  const remaining = Math.max(0, input.target - futureInitial)
  if (monthlyRate <= 0) return remaining / months
  return (remaining * monthlyRate) / (factor - 1)
}

export interface CategoryAverage {
  categoryId: string
  name: string
  average: number
  total: number
}

/** Média mensal de gastos pagos por categoria nas competências informadas. */
export function averageSpendByCategory(
  transactions: Transaction[],
  months: string[],
): CategoryAverage[] {
  const monthSet = new Set(months)
  const monthCount = Math.max(1, months.length)
  const totals = new Map<string, { name: string; total: number }>()

  for (const transaction of transactions) {
    if (transaction.type !== 'expense' || transaction.status !== 'paid') continue
    if (!monthSet.has(transaction.date.slice(0, 7))) continue
    const current = totals.get(transaction.categoryId)
    totals.set(transaction.categoryId, {
      name: transaction.categoryName,
      total: (current?.total ?? 0) + transaction.amount,
    })
  }

  return [...totals.entries()]
    .map(([categoryId, item]) => ({
      categoryId,
      name: item.name,
      total: item.total,
      average: item.total / monthCount,
    }))
    .sort((a, b) => b.average - a.average)
}

/** Média mensal de despesas pagas nas competências informadas (0 sem histórico). */
export function averageMonthlyExpense(transactions: Transaction[], months: string[]): number {
  if (months.length === 0) return 0
  const monthSet = new Set(months)
  let total = 0
  for (const transaction of transactions) {
    if (transaction.type !== 'expense' || transaction.status !== 'paid') continue
    if (monthSet.has(transaction.date.slice(0, 7))) total += transaction.amount
  }
  return total / months.length
}

export interface NextMonthCommitment {
  fixed: number
  installments: number
  installmentCount: number
  installmentGroups: number
  lastInstallmentMonth: string | null
  total: number
}

/** O que já está comprometido no mês seguinte (fixos + parcelas lançadas). */
export function nextMonthCommitment(transactions: Transaction[], nextMonth: string): NextMonthCommitment {
  let fixed = 0
  let installments = 0
  const groups = new Set<string>()
  let installmentCount = 0
  let lastInstallmentMonth: string | null = null

  for (const transaction of transactions) {
    if (transaction.type !== 'expense') continue
    const txnMonth = transaction.date.slice(0, 7)
    if (transaction.installmentGroupId && txnMonth >= nextMonth) {
      if (!lastInstallmentMonth || txnMonth > lastInstallmentMonth) lastInstallmentMonth = txnMonth
    }
    if (txnMonth !== nextMonth) continue
    if (transaction.installmentGroupId) {
      installments += transaction.amount
      groups.add(transaction.installmentGroupId)
      installmentCount += 1
    } else if (transaction.kind === 'fixed') {
      fixed += transaction.amount
    }
  }

  return {
    fixed,
    installments,
    installmentCount,
    installmentGroups: groups.size,
    lastInstallmentMonth,
    total: fixed + installments,
  }
}

/** Chave da semana (segunda-feira, UTC) no formato YYYY-MM-DD. */
export function weekKey(value: Date | string = new Date()): string {
  const date = typeof value === 'string' ? new Date(value) : value
  const day = date.getUTCDay()
  const diff = (day + 6) % 7
  const monday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - diff))
  return monday.toISOString().slice(0, 10)
}
