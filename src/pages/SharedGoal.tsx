import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { CalendarDays, CheckCircle2, HeartHandshake, Target } from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { formatCurrencyRaw, formatDate } from '@/lib/format'
import { Badge, Button, Card, Progress, Skeleton } from '@/components/ui'
import { Logo } from '@/components/Logo'
import { GoalOrbit, OrbitRing } from '@/components/Orbit'
import { useAuth } from '@/stores/auth'

export function SharedGoal() {
  const { token = '' } = useParams()
  const authToken = useAuth((state) => state.token)
  const { data, isLoading, error } = useQuery({
    queryKey: ['shared-goal', token],
    queryFn: () => api.shared.goal(token),
    enabled: Boolean(token),
    retry: 0,
  })

  const revoked = error instanceof ApiError && error.status === 404

  return (
    <div className="min-h-full bg-canvas">
      <header className="border-b border-ink-300/70 bg-surface">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link to={authToken ? '/' : '/login'} aria-label="Kalisto">
            <Logo />
          </Link>
          <Link to={authToken ? '/' : '/cadastro'}>
            <Button size="sm" variant={authToken ? 'secondary' : 'primary'}>
              {authToken ? 'Abrir meu painel' : 'Criar minha conta grátis'}
            </Button>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {isLoading ? (
          <Card className="space-y-4 p-8">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-16 w-32" />
            <Skeleton className="h-3 w-full" />
          </Card>
        ) : revoked || !data ? (
          <Card className="p-8 text-center">
            <OrbitRing size={64} className="mx-auto text-ink-400" label="Link indisponível" />
            <h1 className="mt-4 text-xl font-semibold">Este link de acompanhamento não está mais ativo</h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-500">
              Quem compartilhou a meta pode ter revogado o link. Peça um novo convite de apoio.
            </p>
            <Link to={authToken ? '/' : '/cadastro'} className="mt-5 inline-block">
              <Button>{authToken ? 'Voltar ao painel' : 'Conhecer o Kalisto'}</Button>
            </Link>
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="text-center">
              <Badge tone="accent">
                <HeartHandshake size={12} /> Convite de apoio
              </Badge>
              <h1 className="mt-3 text-2xl font-semibold sm:text-3xl">{data.title}</h1>
              <p className="mt-2 text-sm text-ink-500">
                Você foi convidado(a) para acompanhar esta meta. Só o progresso aparece aqui — nenhum dado de conta ou
                lançamento é compartilhado.
              </p>
            </div>

            <Card className="p-6 sm:p-8">
              <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
                <GoalOrbit
                  progress={data.percent}
                  completed={data.status === 'completed'}
                  size={124}
                  className={data.status === 'completed' ? 'orbit-celebrate' : undefined}
                />
                <div className="min-w-0 flex-1 text-center sm:text-left">
                  <p className="text-xs font-medium uppercase tracking-wide text-ink-500">Valor arrecadado</p>
                  <p className="mt-1 text-4xl font-semibold tabular-nums text-brand-700">
                    {formatCurrencyRaw(data.savedAmount)}
                  </p>
                  <p className="mt-1 text-sm text-ink-500">{data.percent.toFixed(0)}% do objetivo</p>
                  <Progress
                    value={data.percent}
                    tone={data.status === 'completed' ? 'brand' : 'accent'}
                    className="mt-4 h-3"
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs text-ink-500 sm:justify-start">
                    <span className="inline-flex items-center gap-1">
                      <Target size={13} /> {data.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                          <CheckCircle2 size={13} /> Meta concluída!
                        </span>
                      ) : (
                        'Meta em andamento'
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays size={13} /> Atualizado em {formatDate(data.updatedAt)}
                    </span>
                  </div>
                </div>
              </div>
            </Card>

            <Card className="border-brand-200 bg-brand-50/40 p-5 text-center">
              <p className="text-sm text-ink-700">
                Que tal organizar o seu dinheiro também? O Kalisto calcula tudo no seu navegador e não pede senha do banco.
              </p>
              <Link to={authToken ? '/' : '/cadastro'} className="mt-3 inline-block">
                <Button>
                  {authToken ? 'Ir para o meu painel' : 'Começar grátis no Kalisto'}
                </Button>
              </Link>
            </Card>
          </div>
        )}
      </main>
    </div>
  )
}
