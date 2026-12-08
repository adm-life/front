import type { ReactNode } from 'react'
import { CheckCircle2, LineChart, PiggyBank, Sparkles } from 'lucide-react'
import { Logo } from '@/components/Logo'

const highlights = [
  {
    icon: PiggyBank,
    title: 'Auto-organização financeira',
    text: 'Lançamentos rápidos, orçamentos com alertas e visão clara do mês.',
  },
  {
    icon: LineChart,
    title: 'Decisões com números',
    text: 'Simule PRICE e SAC, projete aportes com Selic e IPCA.',
  },
  {
    icon: Sparkles,
    title: 'Vida além do dinheiro',
    text: 'Projetos pessoais, biblioteca e trilhas de vídeos para evoluir.',
  },
]

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="flex min-h-full flex-col bg-surface">
        <div className="flex items-center px-6 py-5">
          <Logo />
        </div>
        <div className="flex flex-1 items-center justify-center px-6 pb-10">
          <div className="w-full max-w-sm">{children}</div>
        </div>
        <p className="px-6 pb-6 text-center text-xs text-ink-400">
          Seus extratos e relatórios são processados no navegador. A API guarda apenas os dados que você cadastra.
        </p>
      </div>

      <div className="relative hidden overflow-hidden bg-brand-800 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-600/50 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-accent-500/20 blur-3xl" />
        <div
          className="pointer-events-none absolute right-10 top-1/3 h-64 w-64 rounded-full border border-accent-300/20"
          aria-hidden="true"
        />

        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium">
            <Sparkles size={14} className="text-accent-300" /> Finanças + qualidade de vida
          </span>
          <h2 className="mt-6 max-w-md font-display text-3xl font-semibold leading-tight text-balance">
            Coloque seu dinheiro em órbita com a vida que você quer viver.
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/70">
            Um painel para organizar o presente, simular decisões e abrir espaço para seus projetos pessoais.
          </p>
        </div>

        <div className="relative mt-10 space-y-3">
          {highlights.map((item) => (
            <div key={item.title} className="flex items-start gap-3 rounded-xl bg-white/10 p-3 backdrop-blur">
              <item.icon size={18} className="mt-0.5 text-accent-300" />
              <div>
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-xs text-white/65">{item.text}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="relative mt-10 flex items-center gap-3 text-xs text-white/50">
          <span className="h-px flex-1 bg-white/20" />
          <CheckCircle2 size={14} /> Gratuito e com dados públicos oficiais
          <span className="h-px flex-1 bg-white/20" />
        </div>
      </div>
    </div>
  )
}
