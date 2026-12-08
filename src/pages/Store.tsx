import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  Briefcase,
  Check,
  Clock,
  ExternalLink,
  GraduationCap,
  Handshake,
  Lock,
  MessageCircle,
  ShoppingBag,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import { Link } from 'react-router-dom'
import { api } from '@/lib/api'
import { ORDER_STATUS_LABELS, PRODUCT_TYPE_LABELS, PRODUCT_TYPE_PLURALS } from '@/lib/catalog'
import { formatCurrency } from '@/lib/format'
import type { Product, ProductType } from '@/types'
import { Badge, Button, Card, EmptyState, Modal, PageHeader, Segmented, Skeleton } from '@/components/ui'

const TYPE_ICONS: Record<ProductType, typeof GraduationCap> = {
  course: GraduationCap,
  orientation: MessageCircle,
  mentorship: Handshake,
  consulting: Briefcase,
}

type Filter = 'all' | ProductType

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'all', label: 'Tudo' },
  { value: 'course', label: PRODUCT_TYPE_PLURALS.course },
  { value: 'orientation', label: PRODUCT_TYPE_PLURALS.orientation },
  { value: 'mentorship', label: PRODUCT_TYPE_PLURALS.mentorship },
  { value: 'consulting', label: PRODUCT_TYPE_PLURALS.consulting },
]

export function Store() {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState<Filter>('all')
  const [selected, setSelected] = useState<Product | null>(null)

  const { data: products = [], isLoading } = useQuery({
    queryKey: ['catalog', 'products'],
    queryFn: () => api.catalog.products(),
  })

  const { data: orders = [] } = useQuery({ queryKey: ['orders', 'mine'], queryFn: api.orders.mine })

  const pendingByProduct = useMemo(() => {
    const map = new Map<string, string>()
    for (const order of orders) {
      if (order.status === 'pending') map.set(order.productId, order.id)
    }
    return map
  }, [orders])

  const visible = useMemo(
    () =>
      (filter === 'all' ? products : products.filter((product) => product.type === filter)).filter(
        (product) => product.active !== false,
      ),
    [products, filter],
  )

  const purchase = useMutation({
    mutationFn: (product: Product) => api.orders.create(product.id),
    onSuccess: (order) => {
      if (order.status === 'paid') {
        toast.success('Acesso liberado! Aproveite.')
      } else {
        toast.success('Pedido registrado. As instruções de pagamento vão por e-mail.')
      }
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'products'] })
      setSelected(null)
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const current = selected ? products.find((product) => product.id === selected.id) ?? selected : null
  const pendingOrderId = current ? pendingByProduct.get(current.id) : undefined

  return (
    <div className="space-y-5">
      <PageHeader
        title="Loja"
        description="Cursos, orientações, acompanhamentos e consultorias para acelerar seus planos."
        actions={
          <Link to="/planos">
            <Button variant="secondary" size="md">
              <Sparkles size={15} /> Meu plano
            </Button>
          </Link>
        }
      />

      <div className="rounded-card border border-brand-200 bg-brand-50/60 p-4 text-sm text-brand-900">
        <p className="font-medium">Como funciona</p>
        <p className="mt-1 text-brand-900/80">
          Escolha um serviço, registre o pedido e receba as instruções de pagamento por e-mail. Assim que o
          pagamento é confirmado, o acesso aparece aqui e em “Meu plano”.
        </p>
      </div>

      <Segmented value={filter} onChange={setFilter} options={FILTERS} />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-56" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<ShoppingBag size={22} />}
            title="Nenhum serviço nesta categoria"
            description="Novos cursos e acompanhamentos entram no catálogo aos poucos. Volte em breve."
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((product) => {
            const Icon = TYPE_ICONS[product.type]
            const pending = pendingByProduct.has(product.id)
            return (
              <Card key={product.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-100 text-brand-700">
                    <Icon size={18} />
                  </span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {product.featured ? <Badge tone="accent">Destaque</Badge> : null}
                    <Badge tone="neutral">{PRODUCT_TYPE_LABELS[product.type]}</Badge>
                  </div>
                </div>

                <h2 className="mt-3 text-base font-semibold leading-snug">{product.title}</h2>
                <p className="mt-1 flex-1 text-sm text-ink-500">{product.summary}</p>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-400">
                  {product.durationLabel ? (
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} /> {product.durationLabel}
                    </span>
                  ) : null}
                  {product.formatLabel ? <span>{product.formatLabel}</span> : null}
                </div>

                <div className="mt-4 flex items-end justify-between gap-2 border-t border-ink-300/60 pt-3">
                  <div>
                    {product.compareAtPrice ? (
                      <p className="text-xs text-ink-400 line-through">
                        {formatCurrency(product.compareAtPrice)}
                      </p>
                    ) : null}
                    <p className="text-lg font-semibold tabular-nums">
                      {product.price === 0 ? 'Grátis' : formatCurrency(product.price)}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => setSelected(product)}>
                    Ver detalhes
                  </Button>
                </div>

                {product.owned ? (
                  <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-700">
                    <Check size={12} /> Você tem acesso
                  </p>
                ) : pending ? (
                  <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                    <Clock size={12} /> Pedido aguardando confirmação
                  </p>
                ) : null}
              </Card>
            )
          })}
        </div>
      )}

      <Modal
        open={Boolean(current)}
        onClose={() => setSelected(null)}
        title={current?.title ?? ''}
        description={current ? PRODUCT_TYPE_LABELS[current.type] : undefined}
        width="max-w-xl"
        footer={
          current ? (
            current.owned ? (
              current.accessUrl ? (
                <a href={current.accessUrl} target="_blank" rel="noreferrer">
                  <Button>
                    <ExternalLink size={15} /> Acessar conteúdo
                  </Button>
                </a>
              ) : (
                <p className="text-xs text-ink-500">
                  Acesso liberado. Nossa equipe combina os próximos passos por e-mail.
                </p>
              )
            ) : pendingOrderId ? (
              <Link to="/planos">
                <Button variant="secondary">
                  Ver meu pedido <ArrowRight size={15} />
                </Button>
              </Link>
            ) : (
              <Button onClick={() => current && purchase.mutate(current)} disabled={purchase.isPending}>
                <ShoppingBag size={15} />
                {purchase.isPending
                  ? 'Registrando…'
                  : current.price === 0
                    ? 'Quero acesso'
                    : `Solicitar — ${formatCurrency(current.price)}`}
              </Button>
            )
          ) : null
        }
      >
        {current ? (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-ink-600">{current.description ?? current.summary}</p>

            {current.includes.length > 0 ? (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">O que está incluso</p>
                <ul className="mt-2 space-y-1.5">
                  {current.includes.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-ink-600">
                      <Check size={15} className="mt-0.5 shrink-0 text-brand-600" /> {item}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-canvas p-3 text-sm">
              <span className="font-semibold tabular-nums">
                {current.price === 0 ? 'Grátis' : formatCurrency(current.price)}
              </span>
              {current.compareAtPrice ? (
                <span className="text-xs text-ink-400 line-through">
                  {formatCurrency(current.compareAtPrice)}
                </span>
              ) : null}
              {current.durationLabel ? <span className="text-xs text-ink-500">{current.durationLabel}</span> : null}
              {current.formatLabel ? <span className="text-xs text-ink-500">{current.formatLabel}</span> : null}
            </div>

            {current.owned ? (
              <p className="flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-800">
                <Check size={14} /> Este serviço já está liberado na sua conta.
              </p>
            ) : pendingOrderId ? (
              <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <Clock size={14} /> Pedido registrado e {ORDER_STATUS_LABELS.pending.toLowerCase()}.
              </p>
            ) : (
              <p className="flex items-center gap-2 rounded-lg bg-canvas px-3 py-2 text-xs text-ink-500">
                <Lock size={14} /> O acesso é liberado após a confirmação do pagamento.
              </p>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
