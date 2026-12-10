import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Check, Mail, ShieldCheck, Sparkles } from 'lucide-react'
import { api } from '@/lib/api'
import { normalizePlan } from '@/lib/catalog'
import { formatCurrency } from '@/lib/format'
import { useAuth } from '@/stores/auth'
import type { Plan } from '@/types'
import { Badge, Button, Card, PageHeader, Skeleton } from '@/components/ui'

const CONTACT_EMAIL = 'contato@kalisto.com.br'

function planMailto(plan: Plan): string {
  const subject = `Quero assinar o plano ${plan.name}`
  const body = `Olá! Quero assinar o Kalisto ${plan.name} (${formatCurrency(plan.priceMonthly)}/mês). Como faço?`
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

/**
 * Loja: por enquanto só os planos. Os serviços (cursos, orientações,
 * acompanhamentos e consultorias) voltam quando o catálogo for reaberto.
 */
export function Store() {
  const user = useAuth((state) => state.user)
  const currentCode = normalizePlan(user?.plan)

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['catalog', 'plans'],
    queryFn: () => api.catalog.plans(),
  })

  const ordered = useMemo(
    () => [...plans].sort((a, b) => a.priceMonthly - b.priceMonthly),
    [plans],
  )

  return (
    <div className="space-y-5">
      <PageHeader
        title="Loja"
        description="Escolha o plano do Kalisto que combina com o seu momento. Todos são assinatura mensal e podem ser cancelados quando quiser."
      />

      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {ordered.map((plan) => {
            const isCurrent = plan.code === currentCode
            return (
              <Card
                key={plan.id}
                className={
                  plan.highlight
                    ? 'relative flex flex-col border-2 border-brand-500 bg-surface p-5'
                    : 'relative flex flex-col p-5'
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-lg font-semibold">{plan.name}</p>
                    <p className="mt-1 text-xs text-ink-500">{plan.tagline}</p>
                  </div>
                  {isCurrent ? (
                    <Badge tone="success">Seu plano</Badge>
                  ) : plan.highlight ? (
                    <Badge tone="accent">
                      <Sparkles size={11} /> Recomendado
                    </Badge>
                  ) : null}
                </div>

                <p className="mt-4 flex items-baseline gap-1">
                  <span className="text-2xl font-semibold tabular-nums">
                    {plan.priceMonthly > 0 ? formatCurrency(plan.priceMonthly) : 'Grátis'}
                  </span>
                  {plan.priceMonthly > 0 ? <span className="text-xs text-ink-500">/mês</span> : null}
                </p>

                <ul className="mt-4 flex-1 space-y-1.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-1.5 text-xs text-ink-600">
                      <Check size={13} className="mt-0.5 shrink-0 text-brand-600" /> {feature}
                    </li>
                  ))}
                </ul>

                {isCurrent ? (
                  <Button variant="secondary" size="sm" className="mt-4 w-full justify-center" disabled>
                    Plano atual
                  </Button>
                ) : (
                  <a href={planMailto(plan)} className="mt-4">
                    <Button
                      variant={plan.highlight ? 'primary' : 'secondary'}
                      size="sm"
                      className="w-full justify-center"
                    >
                      <Mail size={14} /> Quero este plano <ArrowRight size={14} />
                    </Button>
                  </a>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <Card className="flex items-start gap-3 p-4">
        <ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand-700" />
        <p className="text-xs leading-relaxed text-ink-600">
          A troca de plano é feita pelo suporte: você recebe o link de pagamento, a cobrança passa a ser
          mensal e o acesso é liberado na hora. Para cancelar, basta pedir — sem multa, e o acesso segue
          até o fim do período pago.
        </p>
      </Card>
    </div>
  )
}
