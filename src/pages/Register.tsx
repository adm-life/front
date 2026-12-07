import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight } from 'lucide-react'
import { toast } from 'sonner'
import { api, isMockMode } from '@/lib/api'
import { useAuth } from '@/stores/auth'
import { Button, Card, Field, Input } from '@/components/ui'
import { AuthLayout } from './Login'

const schema = z.object({
  name: z.string().min(2, 'Informe seu nome.'),
  email: z.string().email('Informe um e-mail válido.'),
  password: z.string().min(8, 'Use pelo menos 8 caracteres.'),
  workspaceName: z.string().min(2, 'Dê um nome ao seu workspace.'),
})

type FormData = z.infer<typeof schema>

export function Register() {
  const navigate = useNavigate()
  const setSession = useAuth((state) => state.setSession)
  const [error, setError] = useState('')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { workspaceName: '' },
  })

  async function onSubmit(data: FormData) {
    setError('')
    try {
      const session = await api.register(data)
      setSession(session)
      toast.success('Conta criada! Vamos conectar seu Instagram.')
      navigate('/onboarding', { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível criar a conta.')
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-semibold">Criar conta</h1>
      <p className="mt-1 text-sm text-ink-500">14 dias de Pro, sem cartão de crédito.</p>

      <form className="mt-7 space-y-4" onSubmit={handleSubmit(onSubmit)}>
        <Field label="Seu nome" htmlFor="name" error={errors.name?.message}>
          <Input id="name" autoComplete="name" placeholder="Ana Souza" {...register('name')} />
        </Field>
        <Field label="E-mail" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="ana@exemplo.com" {...register('email')} />
        </Field>
        <Field label="Senha" htmlFor="password" error={errors.password?.message} hint="Mínimo de 8 caracteres.">
          <Input id="password" type="password" autoComplete="new-password" {...register('password')} />
        </Field>
        <Field
          label="Nome do workspace"
          htmlFor="workspaceName"
          error={errors.workspaceName?.message}
          hint="Pode ser o nome da sua marca ou do seu cliente."
        >
          <Input id="workspaceName" placeholder="Ana Creator" {...register('workspaceName')} />
        </Field>

        {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Criando…' : 'Criar conta gratuita'}
          {!isSubmitting ? <ArrowRight size={16} /> : null}
        </Button>
      </form>

      {isMockMode ? (
        <Card className="mt-5 border-dashed bg-brand-50/60 p-3 text-xs leading-relaxed text-brand-800">
          Modo demonstração: os dados ficam apenas no seu navegador.
        </Card>
      ) : null}

      <p className="mt-6 text-center text-sm text-ink-500">
        Já tem conta?{' '}
        <Link to="/login" className="font-medium text-brand-700 hover:underline">
          Entrar
        </Link>
      </p>
    </AuthLayout>
  )
}
