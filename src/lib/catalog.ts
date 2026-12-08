import type {
  OrderStatus,
  PlanAccess,
  PlanResource,
  PlanResourceLabels,
  ProductType,
} from '@/types'

export const PLAN_RESOURCE_LABELS: PlanResourceLabels = {
  transactions: 'Lançamentos',
  budgets: 'Orçamentos',
  goals: 'Metas',
  projects: 'Projetos e tarefas',
  simulators: 'Simuladores',
  projections: 'Projeções',
  library: 'Biblioteca',
  videos: 'Vídeos',
  store: 'Loja de serviços',
  exportData: 'Exportação de dados',
}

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

/** Plano pago (qualquer nível diferente de Free). O recurso de exportação vem do plano. */
export function isPaidPlan(plan: string | null | undefined): boolean {
  return normalizePlan(plan) !== 'free'
}

/** Regra de produto: Free não exporta; Basic e Pro exportam tudo. */
export function canExportData(plan: string | null | undefined): boolean {
  return isPaidPlan(plan)
}

/**
 * Recurso liberado no plano? Sem dados de acesso ainda, não bloqueia (evita
 * piscar a tela); a API continua sendo a proteção real.
 */
export function canAccessResource(
  access: PlanAccess | null | undefined,
  resource: PlanResource,
): boolean {
  if (!access) return true
  return access.resources[resource] !== false
}

export const EXPORT_UPGRADE_HINT = 'A exportação completa está disponível nos planos Basic e Pro.'
