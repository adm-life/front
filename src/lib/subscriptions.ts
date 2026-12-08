import type { Transaction } from '@/types'

export interface DetectedSubscription {
  key: string
  title: string
  categoryName: string
  monthlyAmount: number
  annualAmount: number
  monthsSeen: number
  occurrences: number
  lastDate: string
  nextExpectedDate: string | null
}

const NOISE =
  /\b(pagamento|pagto|pag|compra|debito|credito|cartao|parcela|mensalidade|assinatura|boleto|pix|ref|referente|de|da|do|em)\b/g

/** Compara títulos ignorando acentos, números de fatura/parcela e ruído de extrato. */
export function normalizeTitle(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\d+/g, ' ')
    .replace(/[^a-z\s]/g, ' ')
    .replace(NOISE, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle]
}

function daysBetween(a: string, b: string): number {
  const first = Date.parse(`${a.slice(0, 10)}T00:00:00Z`)
  const second = Date.parse(`${b.slice(0, 10)}T00:00:00Z`)
  return Math.round((second - first) / 86_400_000)
}

function addDays(date: string, days: number): string {
  const parsed = new Date(`${date.slice(0, 10)}T00:00:00Z`)
  parsed.setUTCDate(parsed.getUTCDate() + days)
  return parsed.toISOString().slice(0, 10)
}

/**
 * Encontra cobranças que se repetem todo mês (assinaturas, mensalidades,
 * financiamentos) usando só o histórico de lançamentos já cadastrado.
 */
export function detectSubscriptions(transactions: Transaction[]): DetectedSubscription[] {
  const groups = new Map<string, Transaction[]>()

  for (const transaction of transactions) {
    if (transaction.type !== 'expense') continue
    const key = normalizeTitle(transaction.title)
    if (key.length < 3) continue
    const list = groups.get(key)
    if (list) list.push(transaction)
    else groups.set(key, [transaction])
  }

  const found: DetectedSubscription[] = []

  for (const [key, items] of groups) {
    if (items.length < 2) continue

    const months = new Set(items.map((item) => item.date.slice(0, 7)))
    if (months.size < 2) continue

    const ordered = [...items].sort((a, b) => a.date.localeCompare(b.date))
    const gaps = ordered.slice(1).map((item, index) => daysBetween(ordered[index].date, item.date))
    const averageGap = gaps.reduce((total, gap) => total + gap, 0) / gaps.length

    // Só interessa o que repete em ritmo mensal.
    if (averageGap < 20 || averageGap > 45) continue

    const latest = ordered[ordered.length - 1]
    const monthlyAmount = median(ordered.map((item) => item.amount))
    if (monthlyAmount <= 0) continue

    // Valores que oscilam muito costumam ser gasto variável (mercado, lazer),
    // não uma cobrança fixa.
    const maxDeviation = Math.max(
      ...ordered.map((item) => Math.abs(item.amount - monthlyAmount) / monthlyAmount),
    )
    if (maxDeviation > 0.2) continue

    found.push({
      key,
      title: latest.title,
      categoryName: latest.categoryName,
      monthlyAmount,
      annualAmount: monthlyAmount * 12,
      monthsSeen: months.size,
      occurrences: ordered.length,
      lastDate: latest.date,
      nextExpectedDate: months.size >= 2 ? addDays(latest.date, Math.round(averageGap)) : null,
    })
  }

  return found.sort((a, b) => b.annualAmount - a.annualAmount)
}

export function subscriptionsTotal(subscriptions: DetectedSubscription[]): { monthly: number; annual: number } {
  return subscriptions.reduce(
    (total, item) => ({
      monthly: total.monthly + item.monthlyAmount,
      annual: total.annual + item.annualAmount,
    }),
    { monthly: 0, annual: 0 },
  )
}
