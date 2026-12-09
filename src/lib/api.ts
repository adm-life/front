import type {
  AdminUser,
  AuthSession,
  BcbSeries,
  Book,
  Budget,
  Category,
  CurrencyQuote,
  ExportBundle,
  ExportCapabilities,
  Goal,
  Holiday,
  Order,
  OrderStatus,
  Plan,
  PlanAccess,
  PlanResourceLabels,
  Product,
  ProductType,
  Project,
  RegisterResult,
  Task,
  TaskStatus,
  Transaction,
  TransactionInput,
  TransactionStatus,
  User,
  Video,
  WebhookEvent,
} from '@/types'

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''
const API_PREFIX = `${BASE_URL}/api/v1`

export class ApiError extends Error {
  status: number
  code?: string
  details: Record<string, unknown>

  constructor(message: string, status: number, payload?: Envelope<unknown>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = typeof payload?.code === 'string' ? payload.code : undefined
    this.details = payload && typeof payload === 'object' ? { ...payload } : {}
  }
}

function readToken(): string | null {
  try {
    const raw = localStorage.getItem('kalisto.auth') ?? localStorage.getItem('orbesaldo.auth')
    if (!raw) return null
    const parsed = JSON.parse(raw) as { state?: { token?: string | null } }
    return parsed.state?.token ?? null
  } catch {
    return null
  }
}

interface Envelope<T> {
  success: boolean
  data?: T
  message?: string
  code?: string
  email?: string
  [key: string]: unknown
}

// Nunca expor mensagens técnicas do navegador/servidor para o usuário final.
const TECHNICAL = /\b(fetch|network|econn|enotfound|etimedout|timeout|mongo|mongoose|undefined|null|typeerror|stack|socket|xhr|abort)\b/i

function friendlyMessage(path: string, status: number, message?: string): string {
  if (status === 401 && path === '/auth/login') return 'E-mail ou senha incorretos.'
  if (status >= 500) return 'Tivemos um problema momentâneo. Tente de novo em instantes.'
  if (status === 401) return 'Sua sessão expirou. Entre novamente.'
  if (message && message.trim() && !TECHNICAL.test(message)) return message.trim()

  if (status === 0) return 'Falha na conexão. Verifique sua internet e tente novamente.'
  if (status === 400) return 'Confira os dados informados e tente novamente.'
  if (status === 403) return 'Você não tem permissão para esta ação.'
  if (status === 404) return 'Não encontramos o que você procura.'
  if (status === 409) return 'Esse registro já existe.'
  if (status === 429) return 'Muitas tentativas. Aguarde um instante e tente novamente.'
  return 'Não foi possível concluir a solicitação.'
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = readToken()

  let response: Response
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers ?? {}),
      },
    })
  } catch {
    throw new ApiError(friendlyMessage(path, 0), 0)
  }

  const payload = (await response.json().catch(() => null)) as Envelope<T> | null

  if (!response.ok || !payload?.success) {
    throw new ApiError(friendlyMessage(path, response.status, payload?.message), response.status, payload ?? undefined)
  }

  return payload.data as T
}

function query(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const encoded = search.toString()
  return encoded ? `?${encoded}` : ''
}

export interface TransactionFilters {
  month?: string
  startDate?: string
  endDate?: string
  type?: string
  categoryId?: string
  status?: string
  search?: string
}

export const api = {
  auth: {
    register: (input: { name: string; email: string; password: string }) =>
      request<RegisterResult>('/auth/register', { method: 'POST', body: JSON.stringify(input) }),
    login: (input: { email: string; password: string }) =>
      request<AuthSession>('/auth/login', { method: 'POST', body: JSON.stringify(input) }),
    verifyEmail: (token: string) =>
      request<AuthSession>('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) }),
    resendVerification: (email: string) =>
      request<{ message: string; verificationUrl: string | null }>('/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    forgotPassword: (email: string) =>
      request<{ message: string; resetUrl: string | null }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    resetPassword: (input: { token: string; password: string }) =>
      request<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
  },

  users: {
    me: () => request<User>('/users/me'),
    updateMe: (input: { name: string }) =>
      request<User>('/users/me', { method: 'PUT', body: JSON.stringify(input) }),
    updatePassword: (input: { newPassword: string }) =>
      request<{ message: string }>('/users/me/password', {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    deleteMe: () => request<{ message: string }>('/users/me', { method: 'DELETE' }),
    list: () => request<AdminUser[]>('/users'),
    create: (input: {
      name: string
      email: string
      password: string
      type: 'user' | 'admin'
      plan: string
      status: 'active' | 'inactive' | 'blocked'
    }) => request<AdminUser>('/users', { method: 'POST', body: JSON.stringify(input) }),
    update: (
      id: string,
      input: {
        name?: string
        email?: string
        password?: string
        type?: 'user' | 'admin'
        plan?: string
        status?: 'active' | 'inactive' | 'blocked'
      },
    ) => request<AdminUser>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    setStatus: (id: string, status: 'active' | 'inactive' | 'blocked') =>
      request<AdminUser>(`/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    setPassword: (id: string, newPassword: string) =>
      request<{ message: string }>(`/users/${id}/password`, {
        method: 'PATCH',
        body: JSON.stringify({ newPassword }),
      }),
    setPlan: (id: string, plan: string) =>
      request<User>(`/users/${id}/plan`, { method: 'PATCH', body: JSON.stringify({ plan }) }),
  },

  categories: {
    list: () => request<Category[]>('/categories'),
    create: (input: { name: string; kind: string; bucket: string; color: string }) =>
      request<Category>('/categories', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: { name: string; bucket?: string; color?: string }) =>
      request<Category>(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<{ message: string }>(`/categories/${id}`, { method: 'DELETE' }),
  },

  transactions: {
    list: (filters: TransactionFilters = {}) =>
      request<Transaction[]>(`/transactions${query(filters as Record<string, string>)}`),
    create: (input: TransactionInput) =>
      request<Transaction>('/transactions', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: TransactionInput) =>
      request<Transaction>(`/transactions/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    setStatus: (id: string, status: TransactionStatus) =>
      request<Transaction>(`/transactions/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    remove: (id: string) => request<{ message: string }>(`/transactions/${id}`, { method: 'DELETE' }),
    importBatch: (items: TransactionInput[]) =>
      request<{ created: number; skipped: number[] }>('/transactions/batch', {
        method: 'POST',
        body: JSON.stringify({ items }),
      }),
  },

  budgets: {
    list: (month?: string) => request<Budget[]>(`/budgets${query({ month })}`),
    create: (input: { categoryId: string; limitAmount: number; month?: string | null }) =>
      request<Budget>('/budgets', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: { limitAmount: number; month?: string | null }) =>
      request<Budget>(`/budgets/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<{ message: string }>(`/budgets/${id}`, { method: 'DELETE' }),
  },

  goals: {
    list: () => request<Goal[]>('/goals'),
    create: (input: Omit<Goal, 'id' | 'userId'>) =>
      request<Goal>('/goals', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: Omit<Goal, 'id' | 'userId'>) =>
      request<Goal>(`/goals/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<{ message: string }>(`/goals/${id}`, { method: 'DELETE' }),
  },

  projects: {
    list: () => request<Project[]>('/projects'),
    create: (input: { title: string; description?: string | null; goalId?: string | null }) =>
      request<Project>('/projects', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: { title: string; description?: string | null; goalId?: string | null }) =>
      request<Project>(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<{ message: string }>(`/projects/${id}`, { method: 'DELETE' }),
    createTask: (
      projectId: string,
      input: { title: string; status?: TaskStatus; dueDate?: string | null },
    ) => request<Task>(`/projects/${projectId}/tasks`, { method: 'POST', body: JSON.stringify(input) }),
    updateTask: (
      projectId: string,
      taskId: string,
      input: { title?: string; status?: TaskStatus; dueDate?: string | null; position?: number },
    ) =>
      request<Task>(`/projects/${projectId}/tasks/${taskId}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    removeTask: (projectId: string, taskId: string) =>
      request<{ message: string }>(`/projects/${projectId}/tasks/${taskId}`, { method: 'DELETE' }),
  },

  library: {
    books: () => request<Book[]>('/library/books'),
    createBook: (input: Omit<Book, 'id'>) =>
      request<Book>('/library/books', { method: 'POST', body: JSON.stringify(input) }),
    updateBook: (id: string, input: Omit<Book, 'id'>) =>
      request<Book>(`/library/books/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    removeBook: (id: string) =>
      request<{ message: string }>(`/library/books/${id}`, { method: 'DELETE' }),

    videos: () => request<Video[]>('/library/videos'),
    createVideo: (input: Omit<Video, 'id'>) =>
      request<Video>('/library/videos', { method: 'POST', body: JSON.stringify(input) }),
    updateVideo: (id: string, input: Omit<Video, 'id'>) =>
      request<Video>(`/library/videos/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    removeVideo: (id: string) =>
      request<{ message: string }>(`/library/videos/${id}`, { method: 'DELETE' }),
  },

  integrations: {
    selic: () => request<BcbSeries>('/integrations/selic'),
    cdi: () => request<BcbSeries>('/integrations/cdi'),
    ipca: () => request<BcbSeries>('/integrations/ipca'),
    currency: (pairs = 'USD-BRL,EUR-BRL') =>
      request<CurrencyQuote[]>(`/integrations/currency${query({ pairs })}`),
    holidays: (year: number) => request<Holiday[]>(`/integrations/holidays/${year}`),
  },

  catalog: {
    plans: (includeInactive = false) =>
      request<Plan[]>(`/catalog/plans${includeInactive ? '?all=1' : ''}`),
    createPlan: (input: Partial<Plan> & { name: string }) =>
      request<Plan>('/catalog/plans', { method: 'POST', body: JSON.stringify(input) }),
    updatePlan: (id: string, input: Partial<Plan>) =>
      request<Plan>(`/catalog/plans/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    removePlan: (id: string) =>
      request<{ id: string; removed?: boolean; archived?: boolean; users?: number }>(
        `/catalog/plans/${id}`,
        { method: 'DELETE' },
      ),
    products: (type?: string) => request<Product[]>(`/catalog/products${query({ type })}`),
    product: (slug: string) => request<Product>(`/catalog/products/${slug}`),
    createProduct: (input: Partial<Product> & { title: string; type: ProductType; price: number }) =>
      request<Product>('/catalog/products', { method: 'POST', body: JSON.stringify(input) }),
    updateProduct: (id: string, input: Partial<Product>) =>
      request<Product>(`/catalog/products/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    removeProduct: (id: string) =>
      request<{ id: string; removed?: boolean; archived?: boolean }>(`/catalog/products/${id}`, {
        method: 'DELETE',
      }),
  },

  orders: {
    mine: () => request<Order[]>('/orders'),
    create: (productId: string) =>
      request<Order>('/orders', { method: 'POST', body: JSON.stringify({ productId }) }),
    cancel: (id: string) => request<Order>(`/orders/${id}/cancel`, { method: 'PATCH' }),
    all: (status?: string) => request<Order[]>(`/orders/admin/all${query({ status })}`),
    setStatus: (id: string, status: OrderStatus) =>
      request<Order>(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  },

  plan: {
    resources: () => request<PlanResourceLabels>('/plan/resources'),
    access: () => request<PlanAccess>('/plan/access'),
    expire: () =>
      request<{ checked: number; downgraded: number; skippedAdmin: number; skippedManual: number }>(
        '/plan/expire',
        { method: 'POST' },
      ),
  },

  exports: {
    capabilities: () => request<ExportCapabilities>('/export/capabilities'),
    all: () => request<ExportBundle>('/export/all'),
  },

  webhooks: {
    events: () => request<WebhookEvent[]>('/webhooks/payments/events'),
  },
}
