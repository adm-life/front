export type UserType = 'user' | 'admin'
/** @deprecated use UserType */
export type Role = UserType

export interface OnboardingDiagnosis {
  cardDebt: boolean | null
  savingGoal: boolean | null
  financing: boolean | null
}

export interface User {
  id: string
  name: string
  email: string
  type: UserType
  /** Espelho legado de sessões antigas. */
  role?: UserType
  plan: string
  emailVerified?: boolean
  status?: 'active' | 'inactive' | 'blocked'
  onboardingCompleted?: boolean
  diagnosis?: OnboardingDiagnosis
  streakPaused?: boolean
  streakPrivate?: boolean
  streakFreezeWeek?: string | null
  weeklyEmailEnabled?: boolean
}

export interface AuthSession {
  token: string
  user: User
}

export interface RegisterResult {
  user: User
  message: string
  verificationSent: boolean
  /** Só em desenvolvimento, quando não há provedor de e-mail configurado. */
  verificationUrl: string | null
}

export type TransactionType = 'income' | 'expense'
export type TransactionKind = 'fixed' | 'variable'
export type TransactionStatus = 'paid' | 'pending'
export type Bucket = 'needs' | 'wants' | 'savings'

export interface Category {
  id: string
  userId: string
  name: string
  kind: TransactionType
  bucket: Bucket
  color: string
  isDefault: boolean
}

export interface Transaction {
  id: string
  userId: string
  type: TransactionType
  amount: number
  title: string
  description: string | null
  categoryId: string
  categoryName: string
  date: string
  kind: TransactionKind
  status: TransactionStatus
  notes: string | null
  /** Compra parcelada: agrupa as parcelas geradas. */
  installmentGroupId?: string | null
  installmentIndex?: number | null
  installmentTotal?: number | null
  /** Dados fictícios do modo exemplo. */
  isDemo?: boolean
  /** Presente só na resposta da criação de compra parcelada. */
  installmentsCreated?: number
  createdAt: string
  updatedAt: string
}

export interface TransactionInput {
  type: TransactionType
  amount: number
  title: string
  description?: string | null
  categoryId: string
  date: string
  kind: TransactionKind
  status: TransactionStatus
  notes?: string | null
  /** Quando > 1, o valor é o total da compra e a API gera as parcelas mensais. */
  installments?: number
}

export interface Budget {
  id: string
  userId: string
  categoryId: string
  categoryName: string
  month: string | null
  limitAmount: number
  isDemo?: boolean
}

export type GoalStatus = 'active' | 'completed' | 'archived'

export type GoalTemplate = 'emergency' | null

export interface Goal {
  id: string
  userId: string
  title: string
  description: string | null
  targetAmount: number
  savedAmount: number
  deadline: string | null
  status: GoalStatus
  monthlyContribution?: number | null
  expectedAnnualRate?: number | null
  template?: GoalTemplate
  emergencyMonths?: number | null
  shareToken?: string | null
  isDemo?: boolean
}

export interface GoalInput {
  title: string
  description: string | null
  targetAmount: number
  savedAmount: number
  deadline: string | null
  status?: GoalStatus
  monthlyContribution?: number | null
  expectedAnnualRate?: number | null
  template?: GoalTemplate
  emergencyMonths?: number | null
}

export interface GoalContribution {
  id: string
  userId: string
  goalId: string
  amount: number
  date: string
  note: string | null
  createdAt: string
}

export interface SharedGoal {
  title: string
  percent: number
  savedAmount: number
  status: GoalStatus
  updatedAt: string
}

export interface StreakInfo {
  weeks: string[]
  current: number
  best: number
  activeThisWeek: boolean
  frozenWeek: string | null
  pauseUntil: string | null
  paused: boolean
  isPrivate: boolean
}

export interface WeeklySummary {
  weekIncome: number
  weekExpense: number
  monthLabel: string
  daysLeftInMonth: number
  budgetAlert: { categoryName: string; percent: number; remaining: number } | null
}

export interface PrivacySummary {
  user: {
    name: string
    email: string
    plan: string
    createdAt: string
  }
  counts: {
    transactions: number
    budgets: number
    goals: number
    goalContributions: number
    projects: number
    tasks: number
    categories: number
  }
  stored: string[]
  notStored: string[]
}

export interface DemoResult {
  transactions: number
  budgets: number
  goals: number
  projects: number
  tasks: number
}

export interface Scenario {
  id: string
  name: string
  type: 'financing' | 'installments' | 'buy' | 'value' | 'projection'
  createdAt: string
  monthly: number
  total: number
  interest: number
  months: number
  realFuture: number | null
  note: string | null
}

export type TaskStatus = 'todo' | 'planned' | 'doing' | 'done'

export interface Task {
  id: string
  userId: string
  projectId: string
  title: string
  status: TaskStatus
  position: number
  dueDate: string | null
}

export interface Project {
  id: string
  userId: string
  title: string
  description: string | null
  goalId: string | null
  isDemo?: boolean
  tasks: Task[]
}

export interface Book {
  id: string
  title: string
  author: string
  description: string | null
  category: string
  coverUrl: string | null
  pdfUrl: string
  source: string | null
}

export type VideoTrack = 'financas' | 'saude' | 'estilo'

export interface Video {
  id: string
  title: string
  channel: string
  youtubeId: string
  track: VideoTrack
  description: string | null
  position: number
}

export interface DatedValue {
  date: string
  value: number
}

export interface BcbSeries {
  name: string
  unit: string
  latest: DatedValue | null
  series: DatedValue[]
}

export interface CurrencyQuote {
  pair: string
  name: string
  bid: number
  pctChange: number
  updatedAt: string | null
}

export interface Holiday {
  date: string
  name: string
  type: string
}

export type PlanResource =
  | 'transactions'
  | 'budgets'
  | 'goals'
  | 'projects'
  | 'simulators'
  | 'projections'
  | 'library'
  | 'videos'
  | 'store'
  | 'exportData'

export type PlanResources = Record<PlanResource, boolean>
export type PlanResourceLabels = Record<PlanResource, string>

export interface Plan {
  id: string
  code: string
  name: string
  tagline: string
  priceMonthly: number
  features: string[]
  resources: PlanResources
  highlight: boolean
  position: number
  active: boolean
}

export interface PlanAccess {
  plan: string
  billingPlan: string
  planName: string | null
  isPaid: boolean
  isAdmin: boolean
  expired: boolean
  resources: PlanResources
  canExport: boolean
  labels: PlanResourceLabels
  source: string
  subscriptionStatus: string | null
  currentPeriodEnd: string | null
}

export type ProductType = 'course' | 'orientation' | 'mentorship' | 'consulting'

export interface Product {
  id: string
  slug: string
  type: ProductType
  title: string
  summary: string
  description: string | null
  price: number
  compareAtPrice: number | null
  durationLabel: string | null
  formatLabel: string | null
  includes: string[]
  accessUrl: string | null
  featured: boolean
  active: boolean
  position: number
  owned: boolean
}

export type OrderStatus = 'pending' | 'paid' | 'canceled' | 'refunded'

export interface Order {
  id: string
  userId: string
  productId: string
  productTitle: string
  productType: ProductType
  amount: number
  status: OrderStatus
  paymentMethod: 'pix' | 'card' | 'manual' | 'contact'
  notes: string | null
  paidAt: string | null
  createdAt: string
  userName?: string
  userEmail?: string
}

export interface AdminUser {
  id: string
  name: string
  email: string
  type: UserType
  role?: UserType
  status: 'active' | 'inactive' | 'blocked'
  emailVerified?: boolean
  plan: string
  createdAt: string
}

export interface ExportSubscription {
  provider: string
  planType: string
  status: string
  currentPeriodStart: string | null
  currentPeriodEnd: string | null
  cancelAtPeriodEnd: boolean
}

export interface ExportBundle {
  generatedAt: string
  user: {
    id: string
    name: string
    email: string
    type: UserType
    role?: UserType
    plan: string
    createdAt: string
  }
  categories: Category[]
  transactions: Transaction[]
  budgets: Budget[]
  goals: Goal[]
  goalContributions?: GoalContribution[]
  projects: Project[]
  orders: Order[]
  subscription: ExportSubscription | null
}

export interface ExportCapabilities {
  plan: string
  billingPlan: string
  planName: string | null
  isPaid: boolean
  isAdmin: boolean
  expired: boolean
  canExport: boolean
  resources: PlanResources
  formats: string[]
  requiredPlans: string[]
  subscriptionStatus: string | null
  currentPeriodEnd: string | null
}

export interface WebhookEvent {
  id: string
  provider: string
  providerEventId: string
  type: string
  payload: Record<string, unknown>
  processedAt: string | null
  createdAt: string
}
