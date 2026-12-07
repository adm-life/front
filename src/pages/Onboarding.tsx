import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Instagram,
  Loader2,
  MessageSquare,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Target,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/stores/auth'
import { Badge, Button, Card, Progress } from '@/components/ui'
import { cn } from '@/lib/utils'

const goals = [
  { id: 'sell', icon: ShoppingBag, title: 'Vender mais', text: 'Enviar links e ofertas no direct automaticamente.' },
  { id: 'leads', icon: Users, title: 'Capturar leads', text: 'Coletar e-mail e telefone nas conversas.' },
  { id: 'support', icon: MessageSquare, title: 'Responder dúvidas', text: 'Menu de perguntas frequentes 24h.' },
  { id: 'grow', icon: Target, title: 'Crescer seguidores', text: 'Comment-to-DM e materiais exclusivos.' },
]

const steps = ['Conectar Instagram', 'Seu objetivo', 'Primeira automação', 'Pronto']

export function Onboarding() {
  const navigate = useNavigate()
  const token = useAuth((state) => state.token)
  const user = useAuth((state) => state.user)
  const finishOnboarding = useAuth((state) => state.finishOnboarding)
  const [step, setStep] = useState(0)
  const [connecting, setConnecting] = useState(false)
  const [connected, setConnected] = useState(false)
  const [goal, setGoal] = useState('sell')

  if (!token) return <Navigate to="/login" replace />

  function connect() {
    setConnecting(true)
    window.setTimeout(() => {
      setConnecting(false)
      setConnected(true)
      toast.success('Instagram conectado (simulação).')
    }, 1200)
  }

  function next() {
    if (step === 0 && !connected) {
      toast.error('Conecte uma conta profissional para continuar.')
      return
    }
    setStep((current) => Math.min(current + 1, steps.length - 1))
  }

  return (
    <div className="min-h-full bg-canvas">
      <header className="flex h-16 items-center justify-between border-b border-ink-300/70 bg-white px-5">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">D</div>
          <span className="font-display text-lg font-semibold">DirectFlow</span>
        </div>
        <button className="text-sm text-ink-500 hover:text-ink-900" onClick={() => navigate('/')}>
          Pular por agora
        </button>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-8">
          <div className="flex items-center justify-between text-xs text-ink-500">
            <span className="font-medium text-ink-800">
              Passo {step + 1} de {steps.length}
            </span>
            <span>{steps[step]}</span>
          </div>
          <Progress value={((step + 1) / steps.length) * 100} />
        </div>

        {step === 0 ? (
          <Card className="overflow-hidden">
            <div className="grid gap-6 p-6 sm:grid-cols-[1.1fr_.9fr] sm:p-8">
              <div>
                <Badge tone="brand">
                  <ShieldCheck size={12} /> Conexão oficial
                </Badge>
                <h1 className="mt-4 text-2xl font-semibold">Conecte seu Instagram profissional</h1>
                <p className="mt-2 text-sm leading-relaxed text-ink-500">
                  Usamos o login oficial da Meta. Não pedimos sua senha e você pode revogar o acesso quando quiser.
                </p>

                <ul className="mt-5 space-y-3 text-sm text-ink-600">
                  {[
                    ['Ler e responder mensagens', 'Para a inbox e as automações funcionarem.'],
                    ['Responder comentários', 'Para enviar o link no direct de quem comentar.'],
                    ['Ver perfil e mídias', 'Para personalizar mensagens e escolher o post.'],
                  ].map(([title, text]) => (
                    <li key={title} className="flex gap-3">
                      <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-brand-600" />
                      <span>
                        <strong className="font-medium text-ink-800">{title}.</strong> {text}
                      </span>
                    </li>
                  ))}
                </ul>

                <Button className="mt-6 w-full sm:w-auto" onClick={connect} disabled={connecting || connected}>
                  {connecting ? <Loader2 size={16} className="animate-spin" /> : <Instagram size={16} />}
                  {connected ? 'Instagram conectado' : connecting ? 'Abrindo login da Meta…' : 'Conectar Instagram'}
                </Button>
                <p className="mt-2 text-xs text-ink-400">
                  É preciso ser conta profissional (business ou creator) e pública.
                </p>
              </div>

              <div className="rounded-xl border border-ink-300/70 bg-canvas p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Prévia da conexão</p>
                <div className="mt-3 rounded-xl bg-white p-4 shadow-card">
                  <div className="flex items-center gap-3">
                    <div className="grid h-11 w-11 place-items-center rounded-full bg-brand-600 font-semibold text-white">AC</div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">Ana Creator</p>
                      <p className="text-xs text-ink-500">@ana.creator · 48,2 mil seguidores</p>
                    </div>
                    {connected ? <Badge tone="success" className="ml-auto">Conectado</Badge> : null}
                  </div>
                  <div className="mt-4 space-y-2 text-xs text-ink-500">
                    <div className="flex items-center justify-between">
                      <span>Mensagens</span>
                      <span className={connected ? 'text-emerald-600' : 'text-ink-400'}>{connected ? 'Permitido' : 'Pendente'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Comentários</span>
                      <span className={connected ? 'text-emerald-600' : 'text-ink-400'}>{connected ? 'Permitido' : 'Pendente'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Webhooks</span>
                      <span className={connected ? 'text-emerald-600' : 'text-ink-400'}>{connected ? 'Ativos' : 'Pendente'}</span>
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-ink-400">
                  No ambiente real, este passo abre o diálogo da Meta e retorna para o DirectFlow com a conta conectada.
                </p>
              </div>
            </div>
          </Card>
        ) : null}

        {step === 1 ? (
          <div>
            <h1 className="text-2xl font-semibold">Qual é o seu objetivo principal?</h1>
            <p className="mt-1 text-sm text-ink-500">Isso define o template que vamos sugerir. Você pode mudar depois.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {goals.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setGoal(item.id)}
                  className={cn(
                    'rounded-card border bg-white p-5 text-left shadow-card transition-all',
                    goal === item.id ? 'border-brand-600 ring-2 ring-brand-600/15' : 'border-ink-300/70 hover:border-brand-300',
                  )}
                >
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-50 text-brand-700">
                    <item.icon size={19} />
                  </span>
                  <p className="mt-3 font-medium">{item.title}</p>
                  <p className="mt-1 text-sm text-ink-500">{item.text}</p>
                  {goal === item.id ? <Check size={18} className="mt-3 text-brand-600" /> : null}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_.8fr]">
            <div>
              <Badge tone="brand">
                <Sparkles size={12} /> Sugestão para você
              </Badge>
              <h1 className="mt-3 text-2xl font-semibold">Link do Reels</h1>
              <p className="mt-1 text-sm text-ink-500">
                Quando alguém comentar com a palavra-chave, enviamos uma DM com o link.
              </p>

              <div className="mt-5 space-y-3">
                <div className="rounded-xl border border-ink-300/70 bg-white p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Gatilho</p>
                  <p className="mt-1 text-sm">
                    Comentário em <strong>qualquer Reels</strong> com <strong>"link"</strong> ou <strong>"eu quero"</strong>
                  </p>
                </div>
                <div className="rounded-xl border border-ink-300/70 bg-white p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Ação</p>
                  <p className="mt-1 text-sm">Enviar DM com mensagem + botão "Abrir link" e etiquetar como lead.</p>
                </div>
                <div className="rounded-xl border border-ink-300/70 bg-white p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Segurança</p>
                  <p className="mt-1 text-sm">Uma resposta privada por comentário, respeitando a janela da Meta.</p>
                </div>
              </div>
            </div>

            <div className="rounded-[28px] border-[6px] border-ink-900 bg-white p-3 shadow-float">
              <div className="mx-auto mb-2 h-1 w-16 rounded-full bg-ink-900/20" />
              <div className="flex items-center gap-2 border-b border-ink-300/70 pb-2">
                <div className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-xs font-semibold text-white">AC</div>
                <div>
                  <p className="text-xs font-semibold">ana.creator</p>
                  <p className="text-[10px] text-ink-400">ativo agora</p>
                </div>
              </div>
              <div className="space-y-2 py-4 text-xs">
                <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-ink-300/30 px-3 py-2">
                  Oi! Vi que você comentou <strong>LINK</strong> no Reels 👋
                </div>
                <div className="max-w-[85%] rounded-2xl rounded-bl-sm bg-ink-300/30 px-3 py-2">
                  Aqui está o material que eu prometi:
                </div>
                <div className="ml-auto w-[75%] rounded-xl border border-ink-300 p-2">
                  <div className="h-16 rounded-lg bg-brand-100" />
                  <p className="mt-1.5 text-[11px] font-medium">Guia gratuito</p>
                  <button className="mt-1 w-full rounded-md bg-brand-600 py-1 text-[11px] font-medium text-white">Abrir link</button>
                </div>
              </div>
              <div className="rounded-full border border-ink-300 px-3 py-1.5 text-[11px] text-ink-400">Mensagem…</div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <Card className="mx-auto max-w-xl p-8 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-100 text-brand-700">
              <CheckCircle2 size={28} />
            </div>
            <h1 className="mt-4 text-2xl font-semibold">Tudo pronto, {user?.name?.split(' ')[0] ?? 'Ana'}!</h1>
            <p className="mt-2 text-sm text-ink-500">
              Seu workspace está configurado. A primeira automação já está como rascunho para você revisar e publicar.
            </p>
            <div className="mt-6 space-y-2 text-left text-sm">
              {['Instagram conectado', 'Workspace criado', 'Template "Link do Reels" pronto', 'Webhooks ativos'].map((item) => (
                <div key={item} className="flex items-center gap-2 rounded-lg bg-canvas px-3 py-2">
                  <Check size={15} className="text-brand-600" /> {item}
                </div>
              ))}
            </div>
            <Button
              className="mt-6 w-full"
              onClick={() => {
                finishOnboarding()
                toast.success('Bem-vinda ao DirectFlow!')
                navigate('/', { replace: true })
              }}
            >
              Ir para o painel <ArrowRight size={16} />
            </Button>
          </Card>
        ) : null}

        <div className="mt-8 flex items-center justify-between">
          <Button variant="ghost" onClick={() => setStep((current) => Math.max(current - 1, 0))} disabled={step === 0}>
            <ArrowLeft size={16} /> Voltar
          </Button>
          {step < 3 ? (
            <Button onClick={next}>
              Continuar <ArrowRight size={16} />
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
