import { priceSchedule, sacSchedule } from '@/lib/finance'

export type InterestSystem = 'none' | 'simple' | 'price' | 'sac'

export const SYSTEM_LABELS: Record<InterestSystem, string> = {
  none: 'Sem juros',
  simple: 'Juros simples',
  price: 'PRICE (parcela fixa)',
  sac: 'SAC (parcela decrescente)',
}

/** Parcela de uma compra financiada, com entrada opcional. */
export interface SystemComparison {
  system: InterestSystem
  label: string
  firstInstallment: number
  lastInstallment: number
  totalPaid: number
  totalInterest: number
}

/**
 * Quanto custaria a mesma compra em cada sistema de juros.
 * Serve para mostrar na prática a diferença entre "sem juros", juros simples,
 * PRICE e SAC — sem precisar entender a matemática por trás.
 */
export function compareInterestSystems(input: {
  price: number
  downPayment: number
  months: number
  monthlyRatePercent: number
}): SystemComparison[] {
  const months = Math.max(1, Math.round(input.months))
  const financed = Math.max(0, input.price - Math.max(0, input.downPayment))
  const rate = Math.max(0, input.monthlyRatePercent) / 100

  const total = (schedule: Array<{ installment: number; interest: number }>) => ({
    paid: input.downPayment + schedule.reduce((sum, row) => sum + row.installment, 0),
    interest: schedule.reduce((sum, row) => sum + row.interest, 0),
  })

  const noInterest = total(
    Array.from({ length: months }, () => ({ installment: financed / months, interest: 0 })),
  )

  const simpleInterest = financed * rate * months
  const simple = total(
    Array.from({ length: months }, () => ({
      installment: financed / months + simpleInterest / months,
      interest: simpleInterest / months,
    })),
  )

  const priceRows = priceSchedule(financed, input.monthlyRatePercent, months)
  const sacRows = sacSchedule(financed, input.monthlyRatePercent, months)
  const price = total(priceRows)
  const sac = total(sacRows)

  return [
    {
      system: 'none',
      label: SYSTEM_LABELS.none,
      firstInstallment: financed / months,
      lastInstallment: financed / months,
      totalPaid: noInterest.paid,
      totalInterest: 0,
    },
    {
      system: 'simple',
      label: SYSTEM_LABELS.simple,
      firstInstallment: financed / months + simpleInterest / months,
      lastInstallment: financed / months + simpleInterest / months,
      totalPaid: simple.paid,
      totalInterest: simple.interest,
    },
    {
      system: 'price',
      label: SYSTEM_LABELS.price,
      firstInstallment: priceRows[0]?.installment ?? 0,
      lastInstallment: priceRows[priceRows.length - 1]?.installment ?? 0,
      totalPaid: price.paid,
      totalInterest: price.interest,
    },
    {
      system: 'sac',
      label: SYSTEM_LABELS.sac,
      firstInstallment: sacRows[0]?.installment ?? 0,
      lastInstallment: sacRows[sacRows.length - 1]?.installment ?? 0,
      totalPaid: sac.paid,
      totalInterest: sac.interest,
    },
  ]
}

/** Valor presente de uma série de parcelas iguais (anuidade). */
export function presentValue(installment: number, months: number, monthlyRatePercent: number): number {
  const n = Math.max(1, Math.round(months))
  const rate = monthlyRatePercent / 100
  if (rate === 0) return installment * n
  return (installment * (1 - Math.pow(1 + rate, -n))) / rate
}

/**
 * Taxa mensal embutida numa compra parcelada: resolve, por bisseção, a taxa que
 * faz o valor presente das parcelas ser igual ao valor financiado.
 */
export function implicitMonthlyRate(
  installment: number,
  months: number,
  financed: number,
): number | null {
  const n = Math.max(1, Math.round(months))
  if (installment <= 0 || financed <= 0) return null

  // Sem juros: a soma das parcelas não ultrapassa o valor financiado.
  if (installment * n <= financed + 0.005) return 0

  const gap = (ratePercent: number) => presentValue(installment, n, ratePercent) - financed

  let low = 0
  let high = 300 // 300% ao mês é um teto folgado para o solver

  if (gap(low) <= 0) return 0
  if (gap(high) > 0) return null

  for (let iteration = 0; iteration < 200; iteration += 1) {
    const middle = (low + high) / 2
    const value = gap(middle)
    if (Math.abs(value) < 0.000001) return middle
    if (value > 0) low = middle
    else high = middle
  }

  return (low + high) / 2
}

export type LoanSystem = 'none' | 'simple' | 'compound'

export const LOAN_SYSTEM_LABELS: Record<LoanSystem, string> = {
  none: 'Sem juros',
  simple: 'Juros simples',
  compound: 'Juros compostos',
}

export interface LoanReversalInput {
  installment: number
  months: number
  downPayment: number
  system: LoanSystem
  monthlyRatePercent: number
  /** TAC, IOF, seguro, registro e outras tarifas do contrato. */
  fees: number
  /** `true` quando as taxas entram no valor financiado. */
  feesFinanced: boolean
}

export interface LoanReversalResult {
  /** Valor à vista do produto implícito nas parcelas. */
  productValue: number
  /** Valor financiado (produto - entrada, já com as taxas se financiadas). */
  financed: number
  /** Entrada + parcelas + taxas pagas na entrada. */
  totalPaid: number
  /** Juros nominais pagos. */
  interest: number
  /** Taxas e tarifas informadas. */
  fees: number
  /** Custo Efetivo Total mensal (juros + taxas), em %. */
  cetMonthly: number | null
  cetAnnual: number | null
}

/**
 * Caminho inverso do financiamento: a partir da entrada, das parcelas e do
 * sistema de juros, descobre quanto o produto realmente custa à vista.
 *
 * - Sem juros: valor financiado = parcelas.
 * - Juros simples: valor financiado = parcelas ÷ (1 + i·n).
 * - Juros compostos (PRICE): valor financiado = parcela × (1 - (1+i)^-n) ÷ i.
 *
 * As taxas podem ser financiadas (somadas ao valor financiado) ou pagas na
 * entrada. O CET usa o fluxo real de pagamentos e, por isso, inclui as taxas.
 */
export function reverseLoan(input: LoanReversalInput): LoanReversalResult {
  const months = Math.max(1, Math.round(input.months || 1))
  const installment = Math.max(0, input.installment)
  const downPayment = Math.max(0, input.downPayment)
  const fees = Math.max(0, input.fees)
  const rate = Math.max(0, input.monthlyRatePercent) / 100

  let financed: number
  if (input.system === 'none' || rate === 0) {
    financed = installment * months
  } else if (input.system === 'simple') {
    financed = (installment * months) / (1 + rate * months)
  } else {
    financed = (installment * (1 - Math.pow(1 + rate, -months))) / rate
  }

  const productValue = Math.max(0, downPayment + financed - (input.feesFinanced ? fees : 0))
  const totalPaid = downPayment + installment * months + (input.feesFinanced ? 0 : fees)
  const interest = Math.max(0, installment * months - financed)

  // O CET desconta as parcelas pelo crédito efetivamente recebido, que é o
  // valor financiado menos as taxas (financiadas ou pagas na entrada).
  const cetBase = financed - fees
  const cetMonthly = cetBase > 0.01 ? implicitMonthlyRate(installment, months, cetBase) : null
  const cetAnnual = cetMonthly === null ? null : (Math.pow(1 + cetMonthly / 100, 12) - 1) * 100

  return { productValue, financed, totalPaid, interest, fees, cetMonthly, cetAnnual }
}
