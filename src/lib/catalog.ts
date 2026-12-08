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
  if (!plan) return 'Free'
  return plan.charAt(0).toUpperCase() + plan.slice(1)
}
