import { valuesHidden } from '@/stores/privacy'

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
})

const compactCurrencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
})

/** Máscara usada quando o modo privacidade está ligado. */
const MASK = 'R$ ••••'

export function formatCurrency(value: number): string {
  if (valuesHidden()) return MASK
  return currencyFormatter.format(Number.isFinite(value) ? value : 0)
}

/**
 * Valor sempre visível — usado em arquivos exportados (PDF/Excel), onde a
 * máscara de privacidade não faz sentido.
 */
export function formatCurrencyRaw(value: number): string {
  return currencyFormatter.format(Number.isFinite(value) ? value : 0)
}

export function formatCurrencyCompact(value: number): string {
  if (valuesHidden()) return '••'
  return compactCurrencyFormatter.format(Number.isFinite(value) ? value : 0)
}

export function formatNumber(value: number, digits = 0): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number.isFinite(value) ? value : 0)
}

export function formatPercent(value: number, digits = 1): string {
  return `${formatNumber(value, digits)}%`
}

export function formatDate(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function formatDateShort(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  }).format(date)
}

const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split('-')
  const index = Number(monthNumber) - 1
  const name = MONTHS[index] ?? ''
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${year}`
}

export function monthShortLabel(month: string): string {
  const [, monthNumber] = month.split('-')
  const index = Number(monthNumber) - 1
  const name = MONTHS[index] ?? ''
  return `${name.slice(0, 3).charAt(0).toUpperCase()}${name.slice(1, 3)}`
}

export function monthKey(value: string | Date = new Date()): string {
  const date = typeof value === 'string' ? new Date(value) : value
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

export function addMonths(month: string, delta: number): string {
  const [yearPart, monthPart] = month.split('-')
  const date = new Date(Date.UTC(Number(yearPart), Number(monthPart) - 1 + delta, 1))
  return monthKey(date)
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

export function currentMonth(): string {
  return monthKey(new Date())
}

export function daysUntil(value: string | null): number | null {
  if (!value) return null
  const target = new Date(value)
  if (Number.isNaN(target.getTime())) return null
  const today = new Date()
  const diff = target.getTime() - Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  return Math.ceil(diff / (24 * 60 * 60 * 1000))
}
