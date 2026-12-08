import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CircleDollarSign,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONES,
  PRODUCT_TYPE_LABELS,
  planLabel,
} from '@/lib/catalog'
import { formatCurrency, formatDate } from '@/lib/format'
import type { Order, OrderStatus, Product, ProductType } from '@/types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Segmented,
  Select,
  Textarea,
} from '@/components/ui'

type Tab = 'products' | 'orders' | 'users'

const PRODUCT_TYPES = Object.keys(PRODUCT_TYPE_LABELS) as ProductType[]
const ORDER_STATUSES: OrderStatus[] = ['pending', 'paid', 'canceled', 'refunded']

interface ProductForm {
  id: string | null
  type: ProductType
  title: string
  summary: string
  description: string
  price: string
  compareAtPrice: string
  durationLabel: string
  formatLabel: string
  includes: string
  accessUrl: string
  featured: boolean
  active: boolean
}

const EMPTY_FORM: ProductForm = {
  id: null,
  type: 'course',
  title: '',
  summary: '',
  description: '',
  price: '0',
  compareAtPrice: '',
  durationLabel: '',
  formatLabel: '',
  includes: '',
  accessUrl: '',
  featured: false,
  active: true,
}

function toForm(product: Product): ProductForm {
  return {
    id: product.id,
    type: product.type,
    title: product.title,
    summary: product.summary,
    description: product.description ?? '',
    price: String(product.price),
    compareAtPrice: product.compareAtPrice === null ? '' : String(product.compareAtPrice),
    durationLabel: product.durationLabel ?? '',
    formatLabel: product.formatLabel ?? '',
    includes: product.includes.join('\n'),
    accessUrl: product.accessUrl ?? '',
    featured: product.featured,
    active: product.active,
  }
}

export function Admin() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<Tab>('products')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState<ProductForm | null>(null)
  const [formError, setFormError] = useState('')
  const [deleting, setDeleting] = useState<Product | null>(null)

  const { data: products = [] } = useQuery({
    queryKey: ['catalog', 'products'],
    queryFn: () => api.catalog.products(),
  })

  const { data: orders = [] } = useQuery({ queryKey: ['orders', 'all'], queryFn: () => api.orders.all() })

  const { data: users = [] } = useQuery({ queryKey: ['users', 'all'], queryFn: api.users.list })

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return orders
    return orders.filter(
      (order) =>
        order.productTitle.toLowerCase().includes(term) ||
        (order.userName ?? '').toLowerCase().includes(term) ||
        (order.userEmail ?? '').toLowerCase().includes(term),
    )
  }, [orders, search])

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return users
    return users.filter(
      (user) => user.name.toLowerCase().includes(term) || user.email.toLowerCase().includes(term),
    )
  }, [users, search])

  const saveProduct = useMutation({
    mutationFn: async (data: ProductForm) => {
      const payload = {
        type: data.type,
        title: data.title.trim(),
        summary: data.summary.trim(),
        description: data.description.trim() || null,
        price: Number(data.price.replace(',', '.')),
        compareAtPrice: data.compareAtPrice ? Number(data.compareAtPrice.replace(',', '.')) : null,
        durationLabel: data.durationLabel.trim() || null,
        formatLabel: data.formatLabel.trim() || null,
        includes: data.includes
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
        accessUrl: data.accessUrl.trim() || null,
        featured: data.featured,
        active: data.active,
      }
      if (data.id) return api.catalog.updateProduct(data.id, payload)
      return api.catalog.createProduct(payload)
    },
    onSuccess: () => {
      toast.success(form?.id ? 'Serviço atualizado.' : 'Serviço criado.')
      setForm(null)
      setFormError('')
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'products'] })
    },
    onError: (error: Error) => setFormError(error.message),
  })

  const removeProduct = useMutation({
    mutationFn: (id: string) => api.catalog.removeProduct(id),
    onSuccess: (result) => {
      toast.success(result.archived ? 'Serviço desativado (tem pedidos ligados a ele).' : 'Serviço removido.')
      setDeleting(null)
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'products'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const setOrderStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) => api.orders.setStatus(id, status),
    onSuccess: () => {
      toast.success('Pedido atualizado.')
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
      void queryClient.invalidateQueries({ queryKey: ['catalog', 'products'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const setPlan = useMutation({
    mutationFn: ({ id, plan }: { id: string; plan: string }) => api.users.setPlan(id, plan),
    onSuccess: (user) => {
      toast.success(`Plano de ${user.name} agora é ${planLabel(user.plan)}.`)
      void queryClient.invalidateQueries({ queryKey: ['users', 'all'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!form) return
    if (form.title.trim().length < 3) {
      setFormError('Informe o nome do serviço.')
      return
    }
    setFormError('')
    saveProduct.mutate(form)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Gestão da loja"
        description="Cadastre cursos, orientações, acompanhamentos e consultorias, confirme pagamentos e ajuste o plano dos usuários."
        actions={
          <Segmented
            value={tab}
            onChange={(value) => {
              setTab(value)
              setSearch('')
            }}
            options={[
              { value: 'products', label: `Serviços (${products.length})` },
              { value: 'orders', label: `Pedidos (${orders.length})` },
              { value: 'users', label: `Usuários (${users.length})` },
            ]}
          />
        }
      />

      <div className="flex items-center gap-2 rounded-lg border border-accent-200 bg-accent-50 px-3 py-2 text-xs text-accent-800">
        <ShieldCheck size={15} /> Área restrita a administradores. O acesso do comprador é liberado quando o
        pedido fica como “Liberado”.
      </div>

      {tab !== 'products' ? (
        <div className="relative max-w-sm">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={tab === 'orders' ? 'Buscar por serviço ou pessoa' : 'Buscar por nome ou e-mail'}
            className="pl-9"
            aria-label="Buscar"
          />
        </div>
      ) : null}

      {tab === 'products' ? (
        <>
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-ink-300/50 px-4 py-3">
              <div>
                <p className="text-sm font-semibold">Catálogo</p>
                <p className="text-xs text-ink-500">
                  Serviços inativos continuam no histórico dos pedidos, mas saem da loja.
                </p>
              </div>
              <Button size="sm" onClick={() => setForm({ ...EMPTY_FORM })}>
                <Plus size={15} /> Novo serviço
              </Button>
            </div>

            {products.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<GraduationCap size={22} />}
                  title="Catálogo vazio"
                  description="Cadastre o primeiro serviço para que ele apareça na loja dos usuários."
                />
              </div>
            ) : (
              <div className="divide-y divide-ink-300/40">
                {products.map((product) => (
                  <div key={product.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-medium">{product.title}</p>
                        <Badge tone="neutral">{PRODUCT_TYPE_LABELS[product.type]}</Badge>
                        {product.featured ? <Badge tone="accent">Destaque</Badge> : null}
                        {product.active ? null : <Badge tone="danger">Inativo</Badge>}
                      </div>
                      <p className="truncate text-xs text-ink-500">{product.summary}</p>
                    </div>
                    <span className="text-sm font-medium tabular-nums">
                      {product.price === 0 ? 'Grátis' : formatCurrency(product.price)}
                    </span>
                    <Button variant="ghost" size="icon" onClick={() => setForm(toForm(product))} aria-label="Editar">
                      <Pencil size={15} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleting(product)} aria-label="Remover">
                      <Trash2 size={15} className="text-red-500" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      ) : tab === 'orders' ? (
        <Card className="overflow-hidden">
          {filteredOrders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<CircleDollarSign size={22} />}
                title="Nenhum pedido"
                description="Assim que alguém solicitar um serviço na loja, o pedido aparece aqui para confirmação."
              />
            </div>
          ) : (
            <div className="divide-y divide-ink-300/40">
              {filteredOrders.map((order) => (
                <OrderRow
                  key={order.id}
                  order={order}
                  onChange={(status) => setOrderStatus.mutate({ id: order.id, status })}
                  busy={setOrderStatus.isPending}
                />
              ))}
            </div>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {filteredUsers.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Users size={22} />}
                title="Nenhum usuário"
                description="Ajuste a busca para encontrar a conta desejada."
              />
            </div>
          ) : (
            <div className="divide-y divide-ink-300/40">
              {filteredUsers.map((user) => (
                <div key={user.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-medium">{user.name}</p>
                      {user.role === 'admin' ? <Badge tone="accent">admin</Badge> : null}
                    </div>
                    <p className="truncate text-xs text-ink-500">
                      {user.email} · desde {formatDate(user.createdAt)}
                    </p>
                  </div>
                  <Badge tone="neutral">{planLabel(user.plan)}</Badge>
                  <Select
                    value={user.plan}
                    onChange={(event) => setPlan.mutate({ id: user.id, plan: event.target.value })}
                    className="h-9 w-32"
                    aria-label={`Plano de ${user.name}`}
                  >
                    <option value="free">Free</option>
                    <option value="plus">Plus</option>
                    <option value="pro">Pro</option>
                  </Select>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <Modal
        open={Boolean(form)}
        onClose={() => {
          setForm(null)
          setFormError('')
        }}
        title={form?.id ? 'Editar serviço' : 'Novo serviço'}
        description="O que aparece na loja para os usuários do Kalisto."
        width="max-w-2xl"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setForm(null)
                setFormError('')
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" form="product-form" disabled={saveProduct.isPending}>
              {saveProduct.isPending ? 'Salvando…' : 'Salvar serviço'}
            </Button>
          </>
        }
      >
        {form ? (
          <form id="product-form" onSubmit={onSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tipo" htmlFor="product-type">
                <Select
                  id="product-type"
                  value={form.type}
                  onChange={(event) => setForm({ ...form, type: event.target.value as ProductType })}
                >
                  {PRODUCT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {PRODUCT_TYPE_LABELS[type]}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Nome" htmlFor="product-title">
                <Input
                  id="product-title"
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  placeholder="Ex.: Organização financeira do zero"
                />
              </Field>

              <Field label="Preço (R$)" htmlFor="product-price">
                <Input
                  id="product-price"
                  inputMode="decimal"
                  value={form.price}
                  onChange={(event) => setForm({ ...form, price: event.target.value })}
                />
              </Field>

              <Field label="Preço antigo (opcional)" htmlFor="product-compare">
                <Input
                  id="product-compare"
                  inputMode="decimal"
                  value={form.compareAtPrice}
                  onChange={(event) => setForm({ ...form, compareAtPrice: event.target.value })}
                  placeholder="Deixe vazio para não exibir"
                />
              </Field>
            </div>

            <Field label="Resumo" htmlFor="product-summary" hint="Uma linha que aparece no card da loja.">
              <Input
                id="product-summary"
                value={form.summary}
                onChange={(event) => setForm({ ...form, summary: event.target.value })}
              />
            </Field>

            <Field label="Descrição" htmlFor="product-description">
              <Textarea
                id="product-description"
                rows={3}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Duração" htmlFor="product-duration" hint="Ex.: 4 horas de vídeo">
                <Input
                  id="product-duration"
                  value={form.durationLabel}
                  onChange={(event) => setForm({ ...form, durationLabel: event.target.value })}
                />
              </Field>

              <Field label="Formato" htmlFor="product-format" hint="Ex.: Online, acesso por 12 meses">
                <Input
                  id="product-format"
                  value={form.formatLabel}
                  onChange={(event) => setForm({ ...form, formatLabel: event.target.value })}
                />
              </Field>
            </div>

            <Field
              label="O que está incluso"
              htmlFor="product-includes"
              hint="Um item por linha."
            >
              <Textarea
                id="product-includes"
                rows={3}
                value={form.includes}
                onChange={(event) => setForm({ ...form, includes: event.target.value })}
              />
            </Field>

            <Field
              label="Link de acesso"
              htmlFor="product-access"
              hint="Liberado só para quem tem o serviço. Pode ficar vazio e ser combinado por e-mail."
            >
              <Input
                id="product-access"
                value={form.accessUrl}
                onChange={(event) => setForm({ ...form, accessUrl: event.target.value })}
                placeholder="https://"
              />
            </Field>

            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(event) => setForm({ ...form, featured: event.target.checked })}
                  className="h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500/30"
                />
                Destacar na loja
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(event) => setForm({ ...form, active: event.target.checked })}
                  className="h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500/30"
                />
                Visível na loja
              </label>
            </div>

            {formError ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>
            ) : null}
          </form>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Remover serviço"
        description={deleting?.title}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => deleting && removeProduct.mutate(deleting.id)}
              disabled={removeProduct.isPending}
            >
              Remover
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">
          Serviços com pedidos ligados a eles não são apagados: ficam apenas indisponíveis na loja para preservar o
          histórico.
        </p>
      </Modal>
    </div>
  )
}

function OrderRow({
  order,
  onChange,
  busy,
}: {
  order: Order
  onChange: (status: OrderStatus) => void
  busy: boolean
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="truncate text-sm font-medium">{order.productTitle}</p>
          <Badge tone={ORDER_STATUS_TONES[order.status]}>{ORDER_STATUS_LABELS[order.status]}</Badge>
        </div>
        <p className="truncate text-xs text-ink-500">
          {order.userName ?? '—'} · {order.userEmail ?? '—'} · {formatDate(order.createdAt)}
        </p>
      </div>
      <span className="text-sm font-medium tabular-nums">{formatCurrency(order.amount)}</span>
      <Select
        value={order.status}
        onChange={(event) => onChange(event.target.value as OrderStatus)}
        className="h-9 w-44"
        aria-label={`Status do pedido de ${order.userName ?? 'usuário'}`}
        disabled={busy}
      >
        {ORDER_STATUSES.map((status) => (
          <option key={status} value={status}>
            {ORDER_STATUS_LABELS[status]}
          </option>
        ))}
      </Select>
    </div>
  )
}
