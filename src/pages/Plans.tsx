import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Check, Clock, Mail, ShoppingBag, Sparkles, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONES, normalizePlan, productTypeLabel } from '@/lib/catalog'
import { formatCurrency, formatDate } from '@/lib/format'
import { useAuth } from '@/stores/auth'
import type { Plan } from '@/types'
import { Badge, Button, Card, EmptyState, PageHeader, Skeleton } from '@/components/ui'

const CONTACT_EMAIL = 'contato@kalisto.com.br'

function upgradeMailto(plan: Plan): string {
  const subject = `Quero mudar para o plano ${plan.name}`
  const body = `Olá! Uso o Kalisto e gostaria de saber como mudar para o plano ${plan.name}.`
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

export function Plans() {
  const queryClient = useQueryClient()
  const user = useAuth((state) => state.user)

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['catalog', 'plans'],
    queryFn: () => api.catalog.plans(),
  })

  const { data: orders = [] } = useQuery({ queryKey: ['orders', 'mine'], queryFn: api.orders.mine })

  const currentPlan = useMemo(
    () => plans.find((plan) => plan.code === normalizePlan(user?.plan)) ?? plans[0] ?? null,
    [plans, user?.plan],
  )

  const purchases = useMemo(() => orders.filter((order) => order.status !== 'canceled'), [orders])

  const cancelOrder = useMutation({
    mutationFn: (id: string) => api.orders.cancel(id),
    onSuccess: () => {
      toast.success('Pedido cancelado.')
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'products'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  return (
    <div className="space-y-5">
      <PageHeader
        title="Meu plano"
        description="Veja o plano da sua conta, compare os planos disponíveis e acompanhe as compras feitas na loja."
        actions={
          <Link to="/loja">
            <Button variant="secondary" size="md">
              <ShoppingBag size={15} /> Ir para a loja
            </Button>
          </Link>
        }
      />

      {isLoading ? (
        <Skeleton className="h-40" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="relative overflow-hidden border-brand-200 bg-brand-50/40 p-5 lg:col-span-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-800">Plano atual</p>
              <Sparkles size={16} className="text-brand-700" />
            </div>
            <p className="mt-3 text-2xl font-semibold text-brand-900">{currentPlan?.name ?? 'Free'}</p>
            <p className="mt-1 text-sm text-brand-900/80">{currentPlan?.tagline}</p>
            <p className="mt-4 text-sm font-medium text-brand-900">
              {currentPlan && currentPlan.priceMonthly > 0
                ? `${formatCurrency(currentPlan.priceMonthly)} por mês`
                : 'Sem mensalidade'}
            </p>
            <a href={upgradeMailto(currentPlan ?? ({ name: 'Free' } as Plan))} className="mt-4 inline-block">
              <Button variant="secondary" size="sm">
                <Mail size={14} /> Falar sobre meu plano
              </Button>
            </a>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
            {plans
              .filter((plan) => plan.code !== currentPlan?.code)
              .map((plan) => (
                <Card key={plan.id} className="flex flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-base font-semibold">{plan.name}</p>
                      <p className="mt-1 text-xs text-ink-500">{plan.tagline}</p>
                    </div>
                    {plan.highlight ? <Badge tone="accent">Recomendado</Badge> : null}
                  </div>
                  <p className="mt-3 text-lg font-semibold tabular-nums">
                    {plan.priceMonthly > 0 ? `${formatCurrency(plan.priceMonthly)}/mês` : 'Grátis'}
                  </p>
                  <ul className="mt-3 flex-1 space-y-1.5">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-1.5 text-xs text-ink-600">
                        <Check size={13} className="mt-0.5 shrink-0 text-brand-600" /> {feature}
                      </li>
                    ))}
                  </ul>
                  <a href={upgradeMailto(plan)} className="mt-4">
                    <Button variant="secondary" size="sm" className="w-full justify-center">
                      Quero este plano <ArrowRight size={14} />
                    </Button>
                  </a>
                </Card>
              ))}
          </div>
        </div>
      )}

      <div>
        <h2 className="text-sm font-semibold">Minhas compras</h2>
        <p className="mt-1 text-xs text-ink-500">
          Cursos, orientações, acompanhamentos e consultorias liberados na sua conta.
        </p>

        <div className="mt-3">
          {purchases.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                icon={<ShoppingBag size={22} />}
                title="Nenhuma compra ainda"
                description="Quando você solicitar um serviço na loja, o pedido aparece aqui com o status atualizado."
                action={
                  <Link to="/loja">
                    <Button size="sm">Ver serviços</Button>
                  </Link>
                }
              />
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="divide-y divide-ink-300/40">
                {purchases.map((order) => (
                  <div key={order.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{order.productTitle}</p>
                      <p className="text-xs text-ink-500">
                        {productTypeLabel(order.productType)} · pedido em {formatDate(order.createdAt)}
                      </p>
                    </div>
                    <span className="text-sm font-medium tabular-nums">{formatCurrency(order.amount)}</span>
                    <Badge tone={ORDER_STATUS_TONES[order.status]}>
                      {order.status === 'pending' ? <Clock size={11} /> : null}
                      {ORDER_STATUS_LABELS[order.status]}
                    </Badge>
                    {order.status === 'pending' ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => cancelOrder.mutate(order.id)}
                        disabled={cancelOrder.isPending}
                      >
                        <X size={14} /> Cancelar
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
