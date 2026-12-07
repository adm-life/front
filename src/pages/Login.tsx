import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Instagram, MessageSquare, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { api, isMockMode } from '@/lib/api'
import { useAuth } from '@/stores/auth'
import { Button, Card, Field, Input } from '@/components/ui'

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="flex min-h-full flex-col bg-white">
        <div className="flex items-center gap-2 px-6 py-5">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">D</div>
          <span className="font-display text-lg font-semibold">DirectFlow</span>
        </div>
        <div className="flex flex-1 items-center justify-center px-6 pb-10">
          <div className="w-full max-w-sm">{children}</div>
        </div>
        <p className="px-6 pb-6 text-center text-xs text-ink-400">
          Ao continuar, você concorda com os Termos e a Política de Privacidade.
        </p>
      </div>

      <div className="relative hidden overflow-hidden bg-brand-800 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-600/60 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-accent-500/30 blur-3xl" />
        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium">
            <Sparkles size={14} /> API oficial da Meta
          </span>
          <h2 className="mt-6 max-w-md font-display text-3xl font-semibold leading-tight text-balance">
            Transforme comentários e DMs em vendas, no automático.
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/70">
            Responda em segundos, capture leads e organize sua equipe em uma caixa de entrada feita para o Instagram.
          </p>
        </div>

        <div className="relative mt-10 space-y-3">
          {[
            { icon: Instagram, title: 'Comentou "link"?', text: 'A DM com o link sai em segundos.' },
            { icon: MessageSquare, title: 'Primeiro contato', text: 'Boas-vindas com o tom da sua marca.' },
            { icon: CheckCircle2, title: 'Tudo em um lugar', text: 'Automação, inbox, contatos e métricas.' },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3 rounded-xl bg-white/10 p-3 backdrop-blur">
              <item.icon size={18} className="mt-0.5 text-brand-200" />
              <div>
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-xs text-white/65">{item.text}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="relative mt-10 flex items-center gap-3 text-xs text-white/50">
          <span className="h-px flex-1 bg-white/20" />
          Feito para criadores, lojas e agências
          <span className="h-px flex-1 bg-white/20" />
        </div>
      </div>
    </div>
  )
}

export function Login() {
  const navigate = useNavigate()
  const setSession = useAuth((state) => state.setSession)
  const onboardingDone = useAuth((state) => state.onboardingDone)
  const [email, setEmail] = useState('ana@directflow.app')
  const [password, setPassword] = useState('demo1234')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const session = await api.login(email, password)
      setSession(session)
      toast.success('Bem-vinda de volta!')
      navigate(onboardingDone ? '/' : '/onboarding', { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível entrar.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-semibold">Entrar</h1>
      <p className="mt-1 text-sm text-ink-500">Acesse seu workspace e continue de onde parou.</p>

      <form className="mt-7 space-y-4" onSubmit={onSubmit}>
        <Field label="E-mail" htmlFor="email">
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </Field>
        <Field label="Senha" htmlFor="password">
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </Field>

        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-ink-600">
            <input type="checkbox" className="h-4 w-4 rounded border-ink-300 accent-brand-600" defaultChecked />
            Lembrar de mim
          </label>
          <button type="button" className="font-medium text-brand-700 hover:underline">
            Esqueci a senha
          </button>
        </div>

        {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? 'Entrando…' : 'Entrar'}
          {!loading ? <ArrowRight size={16} /> : null}
        </Button>
      </form>

      {isMockMode ? (
        <Card className="mt-5 border-dashed bg-brand-50/60 p-3 text-xs leading-relaxed text-brand-800">
          <strong className="font-semibold">Modo demonstração.</strong> Qualquer e-mail e senha funcionam. Conecte a API
          depois definindo <code className="rounded bg-white px-1">VITE_API_URL</code>.
        </Card>
      ) : null}

      <p className="mt-6 text-center text-sm text-ink-500">
        Ainda não tem conta?{' '}
        <Link to="/register" className="font-medium text-brand-700 hover:underline">
          Criar gratuitamente
        </Link>
      </p>
    </AuthLayout>
  )
}
