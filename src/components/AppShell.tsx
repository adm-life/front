import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  BookOpen,
  Calculator,
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  KanbanSquare,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Moon,
  PiggyBank,
  Plus,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  X,
  Youtube,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'
import { useTheme } from '@/stores/theme'
import { usePrivacy } from '@/stores/privacy'
import { canAccessResource, planLabel } from '@/lib/catalog'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import type { PlanResource } from '@/types'
import { Avatar, Badge, Button } from '@/components/ui'
import { Logo } from '@/components/Logo'
import { useNotificationManager } from '@/hooks/useNotificationManager'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  resource?: PlanResource
  /** Recurso ainda não liberado: aparece desativado, sem link. */
  soon?: boolean
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const groups: NavGroup[] = [
  {
    label: 'Financeiro',
    items: [
      { to: '/', label: 'Painel', icon: LayoutDashboard, end: true },
      { to: '/lancamentos', label: 'Lançamentos', icon: ArrowLeftRight, resource: 'transactions' },
      { to: '/orcamentos', label: 'Orçamentos', icon: PiggyBank, resource: 'budgets' },
      { to: '/metas', label: 'Metas', icon: Target, resource: 'goals' },
    ],
  },
  {
    label: 'Inteligência financeira',
    items: [
      { to: '/simuladores', label: 'Simuladores', icon: Calculator, resource: 'simulators' },
      { to: '/projecoes', label: 'Projeções', icon: TrendingUp, resource: 'projections' },
    ],
  },
  {
    label: 'Qualidade de vida',
    items: [
      { to: '/projetos', label: 'Projetos', icon: KanbanSquare, resource: 'projects' },
      // Liberados só depois da validação do MVP: aparecem desativados e sem link.
      { to: '/biblioteca', label: 'Biblioteca', icon: BookOpen, soon: true },
      { to: '/videos', label: 'Vídeos', icon: Youtube, soon: true },
    ],
  },
  {
    label: 'Kalisto',
    items: [
      { to: '/planos', label: 'Meu plano', icon: Sparkles },
      { to: '/exportar', label: 'Exportar dados', icon: Download, resource: 'exportData' },
    ],
  },
]

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenu, setUserMenu] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const { user, logout } = useAuth()
  const { theme, toggle: toggleTheme } = useTheme()
  const { hidden, toggle: toggleHidden } = usePrivacy()
  const { data: planAccess } = usePlanAccess()
  const navigate = useNavigate()
  const location = useLocation()

  useNotificationManager()

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    const installed = () => setInstallPrompt(null)
    window.addEventListener('beforeinstallprompt', handler)
    window.addEventListener('appinstalled', installed)
    return () => {
      window.removeEventListener('beforeinstallprompt', handler)
      window.removeEventListener('appinstalled', installed)
    }
  }, [])

  // Atalho "n": abre um novo lançamento quando o foco não está num campo.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'n' && event.key !== 'N') return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return
      event.preventDefault()
      navigate('/lancamentos?novo=1')
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [navigate])

  async function handleInstall() {
    if (!installPrompt) return
    const promptEvent = installPrompt
    // O evento só pode ser usado uma vez; limpa em qualquer escolha ou erro.
    setInstallPrompt(null)
    try {
      await promptEvent.prompt()
      await promptEvent.userChoice.catch(() => null)
    } catch {
      // Se o navegador recusar o prompt, o botão some até um novo beforeinstallprompt.
    }
  }

  const adminGroup: NavGroup | null =
    (user?.type ?? user?.role) === 'admin'
      ? {
          label: 'Administração',
          items: [
            { to: '/curadoria', label: 'Curadoria', icon: ShieldCheck },
            { to: '/gestao', label: 'Gestão', icon: Settings },
          ],
        }
      : null

  const allGroups = adminGroup ? [...groups, adminGroup] : groups

  const current = useMemo(() => {
    const flat = allGroups.flatMap((group) =>
      group.items.map((item) => ({ ...item, group: group.label })),
    )
    return (
      flat.find((item) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to))) ??
      null
    )
  }, [allGroups, location.pathname])

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo />
      </div>

      <nav className="scrollbar-thin mt-2 flex-1 space-y-4 overflow-y-auto px-3 pb-4">
        {allGroups.map((group) => (
          <div key={group.label}>
            <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-ink-500">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) =>
                item.soon ? (
                  <div
                    key={item.to}
                    aria-disabled="true"
                    title="Em breve"
                    className="flex cursor-default items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-ink-400"
                  >
                    <item.icon size={17} />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    <Badge tone="neutral" className="shrink-0">
                      Em breve
                    </Badge>
                  </div>
                ) : (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-brand-100 text-brand-800'
                          : 'text-ink-600 hover:bg-ink-300/20 hover:text-ink-900',
                      )
                    }
                  >
                    <item.icon size={17} />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {item.resource && !canAccessResource(planAccess, item.resource) ? (
                      <Lock size={12} className="text-ink-400" aria-label="Bloqueado no seu plano" />
                    ) : null}
                  </NavLink>
                ),
              )}
            </div>
          </div>
        ))}

        <div>
          <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-ink-500">Conta</p>
          <NavLink
            to="/configuracoes"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                isActive ? 'bg-brand-100 text-brand-800' : 'text-ink-600 hover:bg-ink-300/20 hover:text-ink-900',
              )
            }
          >
            <Settings size={17} />
            Configurações
          </NavLink>
        </div>
      </nav>

      <div className="border-t border-ink-300/70 p-3">
        <NavLink
          to="/privacidade"
          onClick={() => setMobileOpen(false)}
          className="block rounded-lg bg-brand-50 p-3 transition-colors hover:bg-brand-100"
        >
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-brand-800">
            <ShieldCheck size={12} /> Cálculos no seu navegador
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-brand-800/75">
            Simulações, gráficos e arquivos são gerados localmente. Guardamos apenas os números que você cadastra.
          </p>
          <p className="mt-1.5 text-[11px] font-semibold text-brand-700">Ver privacidade →</p>
        </NavLink>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-full bg-canvas">
      <aside className="hidden w-60 shrink-0 border-r border-ink-300/70 bg-surface lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            className="absolute inset-0 bg-ink-900/40"
            onClick={() => setMobileOpen(false)}
            aria-label="Fechar menu"
          />
          <div className="relative h-full w-72 border-r border-ink-300/70 bg-surface shadow-float">
            <button
              className="absolute right-3 top-4 rounded-lg p-1.5 text-ink-500 hover:bg-canvas"
              onClick={() => setMobileOpen(false)}
              aria-label="Fechar menu"
            >
              <X size={18} />
            </button>
            {sidebar}
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-ink-300/70 bg-surface/90 px-4 backdrop-blur lg:px-6">
          <button
            className="rounded-lg p-2 text-ink-600 hover:bg-canvas lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu"
          >
            <Menu size={20} />
          </button>

          <div className="hidden items-center gap-2 text-sm text-ink-500 md:flex">
            <span>{current?.group ?? 'Kalisto'}</span>
            <span className="text-ink-400">/</span>
            <span className="font-medium text-ink-800">{current?.label ?? 'Painel'}</span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <Badge tone="brand" className="hidden sm:inline-flex">
              {planLabel(user?.plan)}
            </Badge>
            {planAccess?.expired ? (
              <Badge tone="warning" className="hidden sm:inline-flex">
                Pagamento pendente
              </Badge>
            ) : null}

            <button
              type="button"
              aria-pressed={hidden}
              aria-label={hidden ? 'Mostrar valores' : 'Ocultar valores'}
              title={hidden ? 'Mostrar valores' : 'Ocultar valores'}
              onClick={toggleHidden}
              className={cn(
                'grid h-9 w-9 place-items-center rounded-lg transition-colors',
                hidden ? 'bg-ink-300/40 text-ink-800' : 'text-ink-500 hover:bg-canvas hover:text-ink-800',
              )}
            >
              {hidden ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Desativar modo escuro' : 'Ativar modo escuro'}
              title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
              onClick={toggleTheme}
              className={cn(
                'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-200',
                theme === 'dark'
                  ? 'border-brand-700 bg-brand-700'
                  : 'border-ink-300 bg-ink-300/50 hover:bg-ink-300/70',
              )}
            >
              <span
                className={cn(
                  'pointer-events-none absolute left-1 grid h-5 w-5 place-items-center rounded-full bg-surface text-ink-700 shadow-sm transition-transform duration-200',
                  theme === 'dark' ? 'translate-x-5 text-accent-300' : 'translate-x-0 text-accent-500',
                )}
              >
                {theme === 'dark' ? <Moon size={12} /> : <Sun size={12} />}
              </span>
            </button>

            {installPrompt ? (
              <Button
                variant="secondary"
                size="sm"
                className="hidden md:inline-flex"
                onClick={() => void handleInstall()}
                title="Instalar o Kalisto como app no navegador"
              >
                <Smartphone size={14} /> Instalar Kalisto
              </Button>
            ) : null}

            <Button size="sm" className="hidden sm:inline-flex" onClick={() => navigate('/lancamentos?novo=1')}>
              <Plus size={15} /> Novo lançamento
            </Button>

            <div className="relative">
              <button
                onClick={() => setUserMenu((open) => !open)}
                className="flex items-center gap-2 rounded-lg p-1 hover:bg-canvas"
                aria-haspopup="menu"
                aria-expanded={userMenu}
              >
                <Avatar name={user?.name ?? 'Conta'} size={28} />
                <ChevronDown size={14} className="text-ink-400" />
              </button>

              {userMenu ? (
                <>
                  <button
                    className="fixed inset-0 z-10 cursor-default"
                    aria-label="Fechar menu"
                    onClick={() => setUserMenu(false)}
                  />
                  <div className="absolute right-0 top-11 z-20 w-56 rounded-xl border border-ink-300/70 bg-surface p-1.5 shadow-float">
                    <div className="px-2 py-1.5">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium">{user?.name}</p>
                        <Badge tone="neutral">{planLabel(user?.plan)}</Badge>
                      </div>
                      <p className="truncate text-xs text-ink-500">{user?.email}</p>
                    </div>
                    <button
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink-600 hover:bg-canvas"
                      onClick={() => {
                        setUserMenu(false)
                        navigate('/configuracoes')
                      }}
                    >
                      <Settings size={15} /> Configurações
                    </button>
                    <button
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink-600 hover:bg-canvas"
                      onClick={() => {
                        setUserMenu(false)
                        logout()
                        navigate('/login')
                      }}
                    >
                      <LogOut size={15} /> Sair
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </header>

        <main className="flex-1">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 lg:px-8 lg:py-8">
            <Outlet />
          </div>
        </main>
        <footer className="border-t border-ink-300/50 px-4 py-3 text-center text-[11px] text-ink-400">
          Cálculos no seu navegador. Guardamos apenas os números que você cadastra.{' '}
          <NavLink to="/privacidade" className="font-medium text-brand-700 underline">
            Privacidade
          </NavLink>
        </footer>
      </div>
    </div>
  )
}
