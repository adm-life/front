import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Lock, Sparkles } from 'lucide-react'
import { canAccessResource, PLAN_RESOURCE_LABELS, planLabel } from '@/lib/catalog'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import type { PlanAccess, PlanResource } from '@/types'
import { Badge, Button, Card } from '@/components/ui'

export function PlanUpgradeGate({
  resource,
  access,
}: {
  resource: PlanResource
  access?: PlanAccess
}) {
  const label = access?.labels?.[resource] ?? PLAN_RESOURCE_LABELS[resource]

  return (
    <div className="mx-auto max-w-xl py-6">
      <Card className="p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <Lock size={22} />
        </span>
        <Badge tone="warning" className="mt-4">
          Plano {planLabel(access?.plan)}
        </Badge>
        <h1 className="mt-3 text-lg font-semibold">{label} não está incluído no seu plano</h1>
        <p className="mt-2 text-sm text-ink-500">
          Esse recurso faz parte de outro plano do Kalisto. Faça upgrade para liberar {label.toLowerCase()} e
          continuar de onde parou.
        </p>
        <div className="mt-5 flex flex-col items-center justify-center gap-2 sm:flex-row">
          <Link to="/planos">
            <Button>
              Ver planos e fazer upgrade <ArrowRight size={14} />
            </Button>
          </Link>
          <Link to="/">
            <Button variant="secondary">Voltar ao painel</Button>
          </Link>
        </div>
        <p className="mt-4 flex items-center justify-center gap-1 text-[11px] text-ink-400">
          <Sparkles size={12} /> Seu plano atual pode ser ajustado pelo administrador da conta.
        </p>
      </Card>
    </div>
  )
}

/**
 * Protege uma página/rota pelo recurso do plano. Enquanto o acesso carrega,
 * não bloqueia (evita “piscar” a tela); a API também valida o recurso.
 */
export function RequirePlanResource({
  resource,
  children,
}: {
  resource: PlanResource
  children: ReactNode
}) {
  const { data, isLoading } = usePlanAccess()
  if (isLoading || !data) return <>{children}</>
  if (canAccessResource(data, resource)) return <>{children}</>
  return <PlanUpgradeGate resource={resource} access={data} />
}
