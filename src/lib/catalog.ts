import type { OrderStatus, ProductType } from '@/types'

export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  course: 'Curso',
  orientation: 'Orientação',
  mentorship: 'Acompanhamento',
  consulting: 'Consultoria',
}

export const PRODUCT_TYPE_PLURALS: Record<ProductType, string> = {
  course: 'Cursos',
  orientation: 'Orientações',
  mentorship: 'Acompanhamentos',
  consulting: 'Consultorias',
}

export function productTypeLabel(type: ProductType | undefined): string {
  return type ? PRODUCT_TYPE_LABELS[type] : 'Serviço'
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Aguardando confirmação',
  paid: 'Liberado',
  canceled: 'Cancelado',
  refunded: 'Reembolsado',
}

export const ORDER_STATUS_TONES: Record<OrderStatus, 'warning' | 'success' | 'neutral' | 'danger'> = {
  pending: 'warning',
  paid: 'success',
  canceled: 'neutral',
  refunded: 'danger',
}

export function planLabel(plan: string | undefined): string {
  const code = normalizePlan(plan)
  if (!code) return 'Free'
  return code.charAt(0).toUpperCase() + code.slice(1)
}

/** `plus` era o nome antigo do Basic — normaliza para não quebrar contas antigas. */
export function normalizePlan(plan: string | null | undefined): string {
  const code = String(plan ?? '').trim().toLowerCase()
  if (!code) return 'free'
  return code === 'plus' ? 'basic' : code
}

export function isPaidPlan(plan: string | null | undefined): boolean {
  const code = normalizePlan(plan)
  return code === 'basic' || code === 'pro'
}

/** Regra de produto: Free não exporta; Basic e Pro exportam tudo. */
export function canExportData(plan: string | null | undefined): boolean {
  return isPaidPlan(plan)
}

export const EXPORT_UPGRADE_HINT = 'A exportação completa está disponível nos planos Basic e Pro.'
