import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  CircleHelp,
  Contact,
  Instagram,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Sparkles,
  Workflow,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'
import { Avatar, Badge, Button } from '@/components/ui'

const navigation = [
  { to: '/', label: 'Visão geral', icon: LayoutDashboard, end: true },
  { to: '/flows', label: 'Automações', icon: Workflow },
  { to: '/inbox', label: 'Caixa de entrada', icon: MessageSquare, badge: 2 },
  { to: '/contacts', label: 'Contatos', icon: Contact },
  { to: '/analytics', label: 'Métricas', icon: BarChart3 },
]

const secondary = [
  { to: '/settings', label: 'Configurações', icon: Settings },
  { to: '/settings/integrations', label: 'Integrações', icon: Sparkles },
]

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [userMenu, setUserMenu] = useState(false)
  const { user, workspace, logout } = useAuth()
  const navigate = useNavigate()

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2 px-5">
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">D</div>
        <span className="font-display text-lg font-semibold">DirectFlow</span>
        <Badge tone="brand" className="ml-auto">
          beta
        </Badge>
      </div>

      <div className="px-3">
        <button className="flex w-full items-center gap-2 rounded-lg border border-ink-300/70 bg-white px-3 py-2 text-left hover:bg-canvas">
          <Instagram size={16} className="text-brand-600" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-medium text-ink-900">@ana.creator</span>
            <span className="block text-[11px] text-ink-500">Conectado</span>
          </span>
          <ChevronDown size={14} className="text-ink-400" />
        </button>
      </div>

      <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-400">Trabalho</p>
        {navigation.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-ink-600 transition-colors',
                isActive ? 'bg-brand-100 text-brand-800' : 'hover:bg-ink-300/20 hover:text-ink-900',
              )
            }
          >
            <item.icon size={17} />
            <span className="flex-1">{item.label}</span>
            {item.badge ? (
              <span className="rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">{item.badge}</span>
            ) : null}
          </NavLink>
        ))}

        <p className="px-2 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wide text-ink-400">Conta</p>
        {secondary.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-ink-600 transition-colors',
                isActive ? 'bg-brand-100 text-brand-800' : 'hover:bg-ink-300/20 hover:text-ink-900',
              )
            }
          >
            <item.icon size={17} />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-ink-300/70 p-3">
        <div className="rounded-lg bg-brand-50 p-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-brand-800">
            <span>Mensagens do plano</span>
            <span>80%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-100">
            <div className="h-full w-4/5 rounded-full bg-brand-600" />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-brand-800/80">16.000 de 20.000 usadas neste ciclo.</p>
          <Button size="sm" className="mt-2 w-full" onClick={() => navigate('/settings/billing')}>
            Ver planos
          </Button>
        </div>
        <button
          onClick={() => navigate('/settings')}
          className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-ink-300/20"
        >
          <Avatar name={user?.name ?? 'Ana'} size={30} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-medium">{user?.name ?? 'Ana Creator'}</span>
            <span className="block truncate text-[11px] text-ink-500">{workspace?.name ?? 'Meu workspace'}</span>
          </span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-full bg-canvas">
      <aside className="hidden w-60 shrink-0 border-r border-ink-300/70 bg-white lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button className="absolute inset-0 bg-ink-900/40" onClick={() => setMobileOpen(false)} aria-label="Fechar menu" />
          <div className="relative h-full w-72 border-r border-ink-300/70 bg-white shadow-float">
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
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-ink-300/70 bg-white/90 px-4 backdrop-blur lg:px-6">
          <button
            className="rounded-lg p-2 text-ink-600 hover:bg-canvas lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu"
          >
            <Menu size={20} />
          </button>

          <div className="hidden items-center gap-2 text-sm text-ink-500 md:flex">
            <span className="font-medium text-ink-800">{workspace?.name ?? 'Ana Creator'}</span>
            <span className="text-ink-300">/</span>
            <span>Painel</span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <Badge tone="warning" className="hidden sm:inline-flex">
              Modo demonstração
            </Badge>
            <Button variant="ghost" size="icon" aria-label="Ajuda">
              <CircleHelp size={18} />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Documentação" onClick={() => navigate('/settings')}>
              <BookOpen size={18} />
            </Button>
            <div className="relative">
              <button
                onClick={() => setUserMenu((open) => !open)}
                className="flex items-center gap-2 rounded-lg p-1 hover:bg-canvas"
                aria-haspopup="menu"
                aria-expanded={userMenu}
              >
                <Avatar name={user?.name ?? 'Ana'} size={28} />
                <ChevronDown size={14} className="text-ink-400" />
              </button>
              {userMenu ? (
                <div className="absolute right-0 top-11 w-48 rounded-xl border border-ink-300/70 bg-white p-1.5 shadow-float">
                  <div className="px-2 py-1.5">
                    <p className="truncate text-sm font-medium">{user?.name}</p>
                    <p className="truncate text-xs text-ink-500">{user?.email}</p>
                  </div>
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
              ) : null}
            </div>
          </div>
        </header>

        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
