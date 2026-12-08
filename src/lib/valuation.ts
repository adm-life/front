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

export interface InstallmentPurchaseInput {
  installment: number
  months: number
  downPayment: number
  /** Taxa usada só para trazer as parcelas a valor de hoje (Selic, CDI, etc). */
  referenceMonthlyRate: number
  /** Preço à vista pedido pela loja, se o usuário souber. */
  price?: number | null
}

export interface InstallmentPurchaseResult {
  financed: number
  totalPaid: number
  /** Entrada + parcelas trazidas a valor presente pela taxa de referência. */
  presentValueToday: number
  /** Quanto o parcelamento custa a mais do que o valor de hoje. */
  financingCost: number
  /** Taxa que a loja embutiu nas parcelas (precisa do preço à vista). */
  implicitMonthlyRate: number | null
  implicitAnnualRate: number | null
  /** Diferença entre o total pago e o preço à vista informado. */
  overPriceAmount: number | null
  overPricePercent: number | null
}

export function installmentPurchase(input: InstallmentPurchaseInput): InstallmentPurchaseResult {
  const months = Math.max(1, Math.round(input.months))
  const installment = Math.max(0, input.installment)
  const downPayment = Math.max(0, input.downPayment)
  const financed = installment * months
  const totalPaid = downPayment + financed

  const pvInstallments = presentValue(installment, months, Math.max(0, input.referenceMonthlyRate))
  const presentValueToday = downPayment + pvInstallments

  const price = input.price && input.price > 0 ? input.price : null
  const financedAtPrice = price ? price - downPayment : 0
  const rate =
    price && financedAtPrice > 0.01 ? implicitMonthlyRate(installment, months, financedAtPrice) : null

  return {
    financed,
    totalPaid,
    presentValueToday,
    financingCost: totalPaid - presentValueToday,
    implicitMonthlyRate: rate,
    implicitAnnualRate: rate === null ? null : (Math.pow(1 + rate / 100, 12) - 1) * 100,
    overPriceAmount: price ? totalPaid - price : null,
    overPricePercent: price && price > 0 ? ((totalPaid - price) / price) * 100 : null,
  }
}
