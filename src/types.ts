export type Role = 'user' | 'admin'

export interface User {
  id: string
  name: string
  email: string
  role: Role
}

export interface AuthSession {
  token: string
  user: User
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
}

export interface Budget {
  id: string
  userId: string
  categoryId: string
  categoryName: string
  month: string | null
  limitAmount: number
}

export type GoalStatus = 'active' | 'completed' | 'archived'

export interface Goal {
  id: string
  userId: string
  title: string
  description: string | null
  targetAmount: number
  savedAmount: number
  deadline: string | null
  status: GoalStatus
}

export type TaskStatus = 'todo' | 'doing' | 'done'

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
