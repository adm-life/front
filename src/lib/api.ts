import {
  mockAccount,
  mockContacts,
  mockConversations,
  mockDashboard,
  mockFlows,
  type Contact,
  type Conversation,
  type DashboardData,
  type Flow,
  type IgAccount,
  type Message,
  mockTags,
} from './mock'

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '')
export const isMockMode = !BASE_URL

export interface SessionUser {
  id: string
  name: string
  email: string
}

export interface SessionWorkspace {
  id: string
  name: string
  plan: string
}

export interface Tag {
  tagId: string
  name: string
  color: string
  count: number
}

export interface Session {
  user: SessionUser
  workspace: SessionWorkspace
  token: string
}

function readToken() {
  try {
    const raw = localStorage.getItem('df.auth')
    if (!raw) return null
    const parsed = JSON.parse(raw) as { state?: { token?: string | null } }
    return parsed.state?.token ?? null
  } catch {
    return null
  }
}

function mapMessage(raw: Record<string, any>): Message {
  const direction = String(raw['direction'] ?? 'inbound')
  const source = String(raw['source'] ?? 'contact')
  const author: Message['author'] =
    direction === 'inbound' ? 'contact' : source === 'automation' || source === 'ai' ? 'bot' : 'agent'
  return {
    id: String(raw['messageId'] ?? raw['id'] ?? crypto.randomUUID()),
    author,
    text: String(raw['text'] ?? ''),
    at: String(raw['sentAt'] ?? new Date().toISOString()),
  }
}

function mapFlow(raw: Record<string, any>): Flow {
  return {
    id: String(raw['flowId'] ?? raw['id']),
    name: String(raw['name'] ?? 'Sem nome'),
    description: String(raw['description'] ?? ''),
    status: (raw['status'] as Flow['status']) ?? 'draft',
    trigger: String(raw['trigger'] ?? 'Sem gatilho'),
    runs: Number(raw['runs'] ?? raw['stats']?.runs ?? 0),
    messages: Number(raw['messages'] ?? raw['stats']?.messagesSent ?? 0),
    clicks: Number(raw['clicks'] ?? raw['stats']?.clicks ?? 0),
    updatedAt: String(raw['updatedAt'] ?? new Date().toISOString()),
    version: Number(raw['version'] ?? 1),
    graph: raw['graph'],
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = readToken()
  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  })
  const payload = (await response.json().catch(() => null)) as
    | { success: boolean; data: T; error?: { message?: string } }
    | null
  if (!response.ok || !payload?.success) {
    throw new Error(payload?.error?.message ?? 'Não foi possível concluir a solicitação.')
  }
  return payload.data
}

function wait(ms = 220) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

const flows = [...mockFlows]
let conversations = mockConversations.map((conversation) => ({
  ...conversation,
  messages: [...conversation.messages],
}))
const contacts = [...mockContacts]
const tags: Tag[] = mockTags.map((name, index) => ({
  tagId: `tag_${index + 1}`,
  name,
  color: '#0e7c66',
  count: contacts.filter((contact) => contact.tags.includes(name)).length,
}))

export const api = {
  isMockMode,

  async login(email: string, _password: string): Promise<Session> {
    if (!isMockMode) {
      const raw = await request<{ user: { userId: string; name: string; email: string }; workspace: { workspaceId: string; name: string; planKey: string }; token: string }>('/api/v1/df/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password: _password }),
      })
      return {
        user: { id: raw.user.userId, name: raw.user.name, email: raw.user.email },
        workspace: { id: raw.workspace.workspaceId, name: raw.workspace.name, plan: raw.workspace.planKey },
        token: raw.token,
      }
    }
    await wait()
    const name = email.split('@')[0]?.replace(/[._-]/g, ' ') ?? 'Ana'
    return {
      user: {
        id: 'user_demo',
        name: name.replace(/\b\w/g, (letter) => letter.toUpperCase()),
        email,
      },
      workspace: { id: 'wsp_demo', name: 'Ana Creator', plan: 'Pro' },
      token: 'demo-token',
    }
  },

  async register(input: { name: string; email: string; password: string; workspaceName: string }): Promise<Session> {
    if (!isMockMode) {
      const raw = await request<{ user: { userId: string; name: string; email: string }; workspace: { workspaceId: string; name: string; planKey: string }; token: string }>('/api/v1/df/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      })
      return {
        user: { id: raw.user.userId, name: raw.user.name, email: raw.user.email },
        workspace: { id: raw.workspace.workspaceId, name: raw.workspace.name, plan: raw.workspace.planKey },
        token: raw.token,
      }
    }
    await wait(350)
    return {
      user: { id: 'user_demo', name: input.name, email: input.email },
      workspace: { id: 'wsp_demo', name: input.workspaceName || 'Meu workspace', plan: 'Trial' },
      token: 'demo-token',
    }
  },

  async dashboard(): Promise<DashboardData> {
    if (!isMockMode) return request<DashboardData>('/api/v1/df/analytics/overview')
    await wait(280)
    return mockDashboard
  },

  async listFlows(): Promise<Flow[]> {
    if (!isMockMode) {
      const items = await request<Array<Record<string, any>>>('/api/v1/df/flows')
      return items.map(mapFlow)
    }
    await wait(260)
    return flows
  },

  async getFlow(id: string): Promise<Flow> {
    if (!isMockMode) {
      const raw = await request<Record<string, any>>(`/api/v1/df/flows/${id}`)
      return mapFlow(raw)
    }
    await wait(140)
    const flow = flows.find((item) => item.id === id)
    if (!flow) throw new Error('Fluxo não encontrado.')
    return { ...flow }
  },

  async setFlowStatus(id: string, status: Flow['status']): Promise<Flow> {
    if (!isMockMode) {
      const raw = await request<Record<string, any>>(`/api/v1/df/flows/${id}/${status === 'active' ? 'resume' : 'pause'}`, {
        method: 'POST',
      })
      return mapFlow(raw)
    }
    await wait(180)
    const flow = flows.find((item) => item.id === id)
    if (!flow) throw new Error('Fluxo não encontrado.')
    flow.status = status
    return { ...flow }
  },

  async createFlow(input: { name: string; templateKey?: string }): Promise<Flow> {
    if (!isMockMode) {
      const raw = await request<Record<string, any>>('/api/v1/df/flows', {
        method: 'POST',
        body: JSON.stringify(input),
      })
      return mapFlow(raw)
    }
    await wait(300)
    const flow: Flow = {
      id: `flow_${flows.length + 1}`,
      name: input.name,
      description: 'Novo fluxo em rascunho.',
      status: 'draft',
      trigger: 'Defina um gatilho',
      runs: 0,
      messages: 0,
      clicks: 0,
      updatedAt: new Date().toISOString(),
      version: 1,
    }
    flows.unshift(flow)
    return flow
  },

  async saveFlow(id: string, input: { name?: string; graph?: unknown; version?: number }): Promise<Flow> {
    if (!isMockMode) {
      const raw = await request<Record<string, any>>(`/api/v1/df/flows/${id}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      })
      return mapFlow(raw)
    }
    await wait(160)
    const flow = flows.find((item) => item.id === id)
    if (!flow) throw new Error('Fluxo não encontrado.')
    Object.assign(flow, input, { updatedAt: new Date().toISOString() })
    return { ...flow }
  },

  async publishFlow(id: string): Promise<{ flow: Flow; versionNumber: number; warnings: unknown[] }> {
    if (!isMockMode) {
      const raw = await request<Record<string, any>>(`/api/v1/df/flows/${id}/publish`, { method: 'POST' })
      return {
        flow: mapFlow(raw.flow ?? raw),
        versionNumber: Number(raw.versionNumber ?? 1),
        warnings: (raw.warnings as unknown[]) ?? [],
      }
    }
    await wait(240)
    const flow = flows.find((item) => item.id === id)
    if (!flow) throw new Error('Fluxo não encontrado.')
    flow.status = 'active'
    return { flow: { ...flow }, versionNumber: 1, warnings: [] }
  },

  async testFlow(id: string, text?: string): Promise<{ messages: Array<Record<string, unknown>>; validation: unknown }> {
    if (!isMockMode) {
      return request<{ messages: Array<Record<string, unknown>>; validation: unknown }>(`/api/v1/df/flows/${id}/test`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      })
    }
    await wait(180)
    return { messages: [], validation: { valid: true, errors: [], warnings: [] } }
  },

  async listConversations(): Promise<Conversation[]> {
    if (!isMockMode) {
      const items = await request<Array<Record<string, any>>>('/api/v1/df/conversations')
      return items.map((item) => ({
        id: String(item['conversationId']),
        name: String(item['contact']?.name ?? 'Contato'),
        username: String(item['contact']?.username ?? ''),
        avatarColor: '#0e7c66',
        preview: String(item['preview'] ?? ''),
        updatedAt: String(item['lastMessageAt'] ?? new Date().toISOString()),
        unread: Number(item['unread'] ?? 0),
        tags: (item['tags'] as string[]) ?? [],
        windowOpen: Boolean(item['windowOpen']),
        messages: [],
      }))
    }
    await wait(240)
    return conversations
  },

  async getMessages(conversationId: string): Promise<Message[]> {
    if (!isMockMode) {
      const items = await request<Array<Record<string, any>>>(`/api/v1/df/conversations/${conversationId}/messages`)
      return items.map(mapMessage)
    }
    await wait(120)
    const conversation = conversations.find((item) => item.id === conversationId)
    return conversation ? [...conversation.messages] : []
  },

  async sendMessage(conversationId: string, text: string): Promise<Message> {
    if (!isMockMode) {
      const raw = await request<Record<string, any>>(`/api/v1/df/conversations/${conversationId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ type: 'text', text }),
      })
      return mapMessage(raw)
    }
    await wait(200)
    const conversation = conversations.find((item) => item.id === conversationId)
    if (!conversation) throw new Error('Conversa não encontrada.')
    const message: Message = {
      id: `m_${Date.now()}`,
      author: 'agent',
      text,
      at: new Date().toISOString(),
    }
    conversation.messages.push(message)
    conversation.preview = text
    conversation.updatedAt = new Date().toISOString()
    conversation.unread = 0
    return message
  },

  async markRead(conversationId: string): Promise<void> {
    if (!isMockMode) {
      await request(`/api/v1/df/conversations/${conversationId}/read`, { method: 'POST' })
      return
    }
    const conversation = conversations.find((item) => item.id === conversationId)
    if (conversation) conversation.unread = 0
  },

  async listTags(): Promise<Tag[]> {
    if (!isMockMode) return request<Tag[]>('/api/v1/df/tags')
    await wait(140)
    return tags.map((tag) => ({ ...tag, count: contacts.filter((contact) => contact.tags.includes(tag.name)).length }))
  },

  async createTag(name: string): Promise<Tag> {
    if (!isMockMode) {
      return request<Tag>('/api/v1/df/tags', { method: 'POST', body: JSON.stringify({ name }) })
    }
    await wait(160)
    if (tags.some((tag) => tag.name.toLowerCase() === name.toLowerCase())) throw new Error('Etiqueta já existe.')
    const tag: Tag = { tagId: `tag_${Date.now()}`, name, color: '#0e7c66', count: 0 }
    tags.push(tag)
    return tag
  },

  async deleteTag(tagId: string): Promise<void> {
    if (!isMockMode) {
      await request(`/api/v1/df/tags/${tagId}`, { method: 'DELETE' })
      return
    }
    await wait(120)
    const index = tags.findIndex((tag) => tag.tagId === tagId)
    if (index >= 0) tags.splice(index, 1)
  },

  async listContacts(): Promise<Contact[]> {
    if (!isMockMode) {
      const items = await request<Array<Contact & { contactId: string }>>('/api/v1/df/contacts')
      return items.map((item) => ({ ...item, id: item.contactId }))
    }
    await wait(260)
    return contacts
  },

  async updateContact(id: string, patch: Partial<Contact>): Promise<Contact> {
    if (!isMockMode) {
      return request<Contact>(`/api/v1/df/contacts/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
    }
    await wait(180)
    const contact = contacts.find((item) => item.id === id)
    if (!contact) throw new Error('Contato não encontrado.')
    Object.assign(contact, patch)
    return { ...contact }
  },

  async getAccount(): Promise<IgAccount> {
    if (!isMockMode) {
      const accounts = await request<Array<Record<string, any>>>('/api/v1/df/instagram/accounts')
      const account = accounts[0]
      if (!account) throw new Error('Nenhuma conta conectada.')
      return {
        igAccountId: String(account['igAccountId']),
        username: String(account['username']),
        name: String(account['name'] ?? account['username']),
        followers: Number(account['followersCount'] ?? 0),
        status: account['status'] === 'connected' ? 'connected' : 'needs_reauth',
        lastEventAt: String(account['webhookLastEventAt'] ?? new Date().toISOString()),
      }
    }
    await wait(180)
    return mockAccount
  },
}
