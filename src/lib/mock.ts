export type FlowStatus = 'active' | 'paused' | 'draft'

export interface Flow {
  id: string
  name: string
  description: string
  status: FlowStatus
  trigger: string
  runs: number
  messages: number
  clicks: number
  updatedAt: string
  version?: number
  graph?: unknown
}

export interface Message {
  id: string
  author: 'contact' | 'agent' | 'bot'
  text: string
  at: string
}

export interface Conversation {
  id: string
  name: string
  username: string
  avatarColor: string
  preview: string
  updatedAt: string
  unread: number
  tags: string[]
  windowOpen: boolean
  messages: Message[]
}

export interface Contact {
  id: string
  name: string
  username: string
  email: string
  tags: string[]
  source: string
  lastInteraction: string
  optOut: boolean
  avatarColor: string
}

export interface IgAccount {
  igAccountId: string
  username: string
  name: string
  followers: number
  status: 'connected' | 'needs_reauth'
  lastEventAt: string
}

export interface DashboardData {
  kpis: { label: string; value: number; change: number; suffix?: string }[]
  series: { day: string; contatos: number; mensagens: number; cliques: number }[]
  topFlows: Flow[]
  alerts: { id: string; tone: 'warning' | 'info'; title: string; description: string }[]
}

const now = Date.now()
const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString()
const daysAgo = (d: number) => new Date(now - d * 86_400_000).toISOString()

export const mockAccount: IgAccount = {
  igAccountId: '17841400000000000',
  username: 'ana.creator',
  name: 'Ana Creator',
  followers: 48210,
  status: 'connected',
  lastEventAt: hoursAgo(0.2),
}

export const mockFlows: Flow[] = [
  {
    id: 'flow_1',
    name: 'Link do Reels',
    description: 'Envia o link do produto para quem comentar no Reels.',
    status: 'active',
    trigger: "Comentário com 'link' ou 'eu quero'",
    runs: 1842,
    messages: 2106,
    clicks: 743,
    updatedAt: hoursAgo(5),
  },
  {
    id: 'flow_2',
    name: 'Boas-vindas ao primeiro contato',
    description: 'Apresenta o trabalho e oferece o cupom de entrada.',
    status: 'active',
    trigger: 'Primeiro contato na DM',
    runs: 964,
    messages: 1208,
    clicks: 311,
    updatedAt: daysAgo(1),
  },
  {
    id: 'flow_3',
    name: 'Captura de e-mail',
    description: 'Pede o e-mail e salva no campo personalizado.',
    status: 'active',
    trigger: "DM com 'material'",
    runs: 412,
    messages: 690,
    clicks: 208,
    updatedAt: daysAgo(2),
  },
  {
    id: 'flow_4',
    name: 'Perguntas frequentes',
    description: 'Menu com preço, prazo e formas de pagamento.',
    status: 'paused',
    trigger: "DM com 'preço' ou 'valor'",
    runs: 127,
    messages: 301,
    clicks: 84,
    updatedAt: daysAgo(6),
  },
  {
    id: 'flow_5',
    name: 'Recuperação de carrinho',
    description: 'Follow-up para quem demonstrou interesse e não comprou.',
    status: 'draft',
    trigger: 'Tag "carrinho" + 2 dias',
    runs: 0,
    messages: 0,
    clicks: 0,
    updatedAt: daysAgo(9),
  },
]

export const mockDashboard: DashboardData = {
  kpis: [
    { label: 'Contatos novos', value: 1284, change: 18.4 },
    { label: 'Conversas abertas', value: 327, change: 6.2 },
    { label: 'Mensagens enviadas', value: 8412, change: 12.8 },
    { label: 'Cliques em links', value: 1937, change: -2.1 },
  ],
  series: Array.from({ length: 14 }).map((_, index) => ({
    day: `${String(index + 20).padStart(2, '0')}/11`,
    contatos: 60 + Math.round(Math.sin(index / 2) * 22 + index * 4),
    mensagens: 320 + Math.round(Math.cos(index / 3) * 60 + index * 12),
    cliques: 70 + Math.round(Math.sin(index / 2.5) * 18 + index * 5),
  })),
  topFlows: mockFlows.slice(0, 3),
  alerts: [
    {
      id: 'alert_1',
      tone: 'warning',
      title: 'Plano Pro em 80% do limite',
      description: 'Você usou 16.000 de 20.000 mensagens automatizadas neste ciclo.',
    },
    {
      id: 'alert_2',
      tone: 'info',
      title: 'Webhooks saudáveis',
      description: 'Último evento recebido há 2 minutos.',
    },
  ],
}

export const mockConversations: Conversation[] = [
  {
    id: 'conv_1',
    name: 'Marina Alves',
    username: 'marina.alves',
    avatarColor: '#0e7c66',
    preview: 'Quero sim! Pode me enviar o link?',
    updatedAt: hoursAgo(0.1),
    unread: 2,
    tags: ['lead', 'reels'],
    windowOpen: true,
    messages: [
      { id: 'm1', author: 'bot', text: 'Oi! Vi que você comentou LINK no Reels. Aqui está o material 👇', at: hoursAgo(0.2) },
      { id: 'm2', author: 'contact', text: 'Quero sim! Pode me enviar o link?', at: hoursAgo(0.1) },
    ],
  },
  {
    id: 'conv_2',
    name: 'Bruno Lima',
    username: 'bruno.lima',
    avatarColor: '#2563eb',
    preview: 'Qual o valor do plano anual?',
    updatedAt: hoursAgo(0.8),
    unread: 0,
    tags: ['dúvida'],
    windowOpen: true,
    messages: [
      { id: 'm3', author: 'contact', text: 'Qual o valor do plano anual?', at: hoursAgo(0.8) },
      { id: 'm4', author: 'agent', text: 'Oi Bruno! O anual fica R$ 690. Quer que eu te mande o link?', at: hoursAgo(0.7) },
    ],
  },
  {
    id: 'conv_3',
    name: 'Camila Rocha',
    username: 'camila.rocha',
    avatarColor: '#ff6b57',
    preview: 'Obrigada! Vou dar uma olhada.',
    updatedAt: hoursAgo(3),
    unread: 0,
    tags: ['cliente'],
    windowOpen: true,
    messages: [
      { id: 'm5', author: 'bot', text: 'Aqui está o cupom BEMVINDA10 🎁', at: hoursAgo(3.2) },
      { id: 'm6', author: 'contact', text: 'Obrigada! Vou dar uma olhada.', at: hoursAgo(3) },
    ],
  },
  {
    id: 'conv_4',
    name: 'Diego Santos',
    username: 'diego.santos',
    avatarColor: '#7c3aed',
    preview: 'Vocês entregam em Curitiba?',
    updatedAt: hoursAgo(26),
    unread: 0,
    tags: [],
    windowOpen: false,
    messages: [{ id: 'm7', author: 'contact', text: 'Vocês entregam em Curitiba?', at: hoursAgo(26) }],
  },
]

export const mockContacts: Contact[] = [
  {
    id: 'ct_1',
    name: 'Marina Alves',
    username: 'marina.alves',
    email: 'marina@exemplo.com',
    tags: ['lead', 'reels'],
    source: 'Comentário',
    lastInteraction: hoursAgo(0.1),
    optOut: false,
    avatarColor: '#0e7c66',
  },
  {
    id: 'ct_2',
    name: 'Bruno Lima',
    username: 'bruno.lima',
    email: 'bruno@exemplo.com',
    tags: ['dúvida'],
    source: 'DM',
    lastInteraction: hoursAgo(0.8),
    optOut: false,
    avatarColor: '#2563eb',
  },
  {
    id: 'ct_3',
    name: 'Camila Rocha',
    username: 'camila.rocha',
    email: 'camila@exemplo.com',
    tags: ['cliente'],
    source: 'Story',
    lastInteraction: hoursAgo(3),
    optOut: false,
    avatarColor: '#ff6b57',
  },
  {
    id: 'ct_4',
    name: 'Diego Santos',
    username: 'diego.santos',
    email: '',
    tags: [],
    source: 'DM',
    lastInteraction: hoursAgo(26),
    optOut: false,
    avatarColor: '#7c3aed',
  },
  {
    id: 'ct_5',
    name: 'Helena Prado',
    username: 'helena.prado',
    email: 'helena@exemplo.com',
    tags: ['vip', 'cliente'],
    source: 'Comentário',
    lastInteraction: daysAgo(2),
    optOut: false,
    avatarColor: '#0ea5e9',
  },
  {
    id: 'ct_6',
    name: 'Rafael Nunes',
    username: 'rafa.nunes',
    email: 'rafa@exemplo.com',
    tags: ['lead'],
    source: 'Anúncio',
    lastInteraction: daysAgo(3),
    optOut: true,
    avatarColor: '#f59e0b',
  },
  {
    id: 'ct_7',
    name: 'Juliana Reis',
    username: 'ju.reis',
    email: 'ju@exemplo.com',
    tags: ['lead', 'vip'],
    source: 'DM',
    lastInteraction: daysAgo(4),
    optOut: false,
    avatarColor: '#db2777',
  },
  {
    id: 'ct_8',
    name: 'Pedro Martins',
    username: 'pedro.martins',
    email: '',
    tags: [],
    source: 'Comentário',
    lastInteraction: daysAgo(6),
    optOut: false,
    avatarColor: '#475569',
  },
]

export const mockTags = ['lead', 'cliente', 'vip', 'reels', 'dúvida']
