import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ExternalLink, MailCheck, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import type { RegisterResult } from '@/types'
import { AuthLayout } from '@/components/AuthLayout'
import { Button, Field, Input, PasswordInput } from '@/components/ui'

export function Register() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<RegisterResult | null>(null)
  const [resending, setResending] = useState(false)
  const [resendInfo, setResendInfo] = useState('')
  const [devUrl, setDevUrl] = useState<string | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')

    if (password.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres.')
      return
    }
    if (password !== confirm) {
      setError('As senhas não conferem.')
      return
    }

    setLoading(true)
    try {
      const created = await api.auth.register({ name, email, password })
      setResult(created)
      setDevUrl(created.verificationUrl)
      toast.success('Conta criada. Falta confirmar seu e-mail.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível criar a conta.')
    } finally {
      setLoading(false)
    }
  }

  async function onResend() {
    if (!result) return
    setResending(true)
    setResendInfo('')
    try {
      const resent = await api.auth.resendVerification(result.user.email)
      setResendInfo(resent.message)
      if (resent.verificationUrl) setDevUrl(resent.verificationUrl)
      toast.success('Se houver uma conta pendente, um novo link foi enviado.')
    } catch (cause) {
      setResendInfo(cause instanceof Error ? cause.message : 'Não foi possível reenviar agora.')
    } finally {
      setResending(false)
    }
  }

  if (result) {
    return (
      <AuthLayout>
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-700">
          <MailCheck size={24} />
        </div>
        <h1 className="mt-4 text-2xl font-semibold">Confirme seu e-mail</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-500">
          Enviamos um link de confirmação para <strong className="text-ink-800">{result.user.email}</strong>.
          Ele vale por <strong className="text-ink-800">30 minutos</strong> e só pode ser usado uma vez.
        </p>

        {!result.verificationSent ? (
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Não conseguimos enviar o e-mail agora. Use o botão abaixo para tentar de novo.
          </p>
        ) : null}

        {resendInfo ? (
          <p className="mt-4 rounded-lg bg-canvas px-3 py-2 text-sm text-ink-600">{resendInfo}</p>
        ) : null}

        {devUrl ? (
          <a
            href={devUrl}
            className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-dashed border-brand-500/60 bg-brand-50/50 px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50"
          >
            Abrir link de teste (desenvolvimento) <ExternalLink size={14} />
          </a>
        ) : null}

        <Button type="button" className="mt-6 w-full" onClick={onResend} disabled={resending}>
          {resending ? 'Reenviando…' : 'Reenviar link de confirmação'}
          {!resending ? <RefreshCw size={16} /> : null}
        </Button>

        <p className="mt-6 text-center text-sm text-ink-500">
          Já confirmou?{' '}
          <Link to="/login" className="font-medium text-brand-700 hover:underline">
            Entrar
          </Link>
        </p>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-semibold">Criar conta</h1>
      <p className="mt-1 text-sm text-ink-500">Leva menos de um minuto. Só e-mail e senha.</p>

      <form className="mt-7 space-y-4" onSubmit={onSubmit}>
        <Field label="Nome" htmlFor="name">
          <Input
            id="name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </Field>
        <Field label="E-mail" htmlFor="email">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </Field>
        <Field label="Senha" htmlFor="password" hint="Mínimo de 8 caracteres.">
          <PasswordInput
            id="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            required
          />
        </Field>
        <Field label="Confirmar senha" htmlFor="confirm">
          <PasswordInput
            id="confirm"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            minLength={8}
            required
          />
        </Field>

        {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? 'Criando conta…' : 'Criar conta'}
          {!loading ? <ArrowRight size={16} /> : null}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-500">
        Já tem conta?{' '}
        <Link to="/login" className="font-medium text-brand-700 hover:underline">
          Entrar
        </Link>
      </p>
    </AuthLayout>
  )
}
