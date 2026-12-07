import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarDays,
  Coins,
  Landmark,
  Lock,
  Palette,
  Pencil,
  Plus,
  Tag,
  Trash2,
  UserRound,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { formatDate, formatPercent } from '@/lib/format'
import { annualFromMonthlySeries } from '@/lib/finance'
import { useAuth } from '@/stores/auth'
import type { Bucket, Category, TransactionType } from '@/types'
import {
  Avatar,
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  Segmented,
  Select,
} from '@/components/ui'

type Tab = 'profile' | 'security' | 'categories' | 'account'

const BUCKET_LABELS: Record<Bucket, string> = {
  needs: 'Necessidades (50%)',
  wants: 'Desejos (30%)',
  savings: 'Poupança e dívidas (20%)',
}

export function Settings() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, updateUser, logout } = useAuth()
  const [tab, setTab] = useState<Tab>('profile')

  const [name, setName] = useState(user?.name ?? '')
  const [profileError, setProfileError] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')

  const [categoryModal, setCategoryModal] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)
  const [categoryName, setCategoryName] = useState('')
  const [categoryKind, setCategoryKind] = useState<TransactionType>('expense')
  const [categoryBucket, setCategoryBucket] = useState<Bucket>('needs')
  const [categoryColor, setCategoryColor] = useState('#0e7c66')
  const [categoryError, setCategoryError] = useState('')
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null)

  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false)

  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: api.categories.list })

  const { data: selic } = useQuery({
    queryKey: ['integrations', 'selic'],
    queryFn: api.integrations.selic,
    retry: 0,
    staleTime: 30 * 60 * 1000,
  })
  const { data: ipca } = useQuery({
    queryKey: ['integrations', 'ipca'],
    queryFn: api.integrations.ipca,
    retry: 0,
    staleTime: 60 * 60 * 1000,
  })
  const { data: currency = [] } = useQuery({
    queryKey: ['integrations', 'currency'],
    queryFn: () => api.integrations.currency('USD-BRL,EUR-BRL'),
    retry: 0,
    staleTime: 10 * 60 * 1000,
  })
  const { data: holidays = [] } = useQuery({
    queryKey: ['integrations', 'holidays'],
    queryFn: () => api.integrations.holidays(new Date().getFullYear()),
    retry: 0,
    staleTime: 24 * 60 * 60 * 1000,
  })

  const ipcaAnnual = ipca?.series ? annualFromMonthlySeries(ipca.series) : null

  const grouped = useMemo(
    () => ({
      income: categories.filter((category) => category.kind === 'income'),
      expense: categories.filter((category) => category.kind === 'expense'),
    }),
    [categories],
  )

  useEffect(() => {
    setName(user?.name ?? '')
  }, [user?.name])

  useEffect(() => {
    if (!categoryModal) return
    setCategoryError('')
    if (editingCategory) {
      setCategoryName(editingCategory.name)
      setCategoryKind(editingCategory.kind)
      setCategoryBucket(editingCategory.bucket)
      setCategoryColor(editingCategory.color)
    } else {
      setCategoryName('')
      setCategoryKind('expense')
      setCategoryBucket('needs')
      setCategoryColor('#0e7c66')
    }
  }, [categoryModal, editingCategory])

  const profileMutation = useMutation({
    mutationFn: () => api.users.updateMe({ name: name.trim() }),
    onSuccess: (updated) => {
      updateUser(updated)
      toast.success('Perfil atualizado.')
      setProfileError('')
    },
    onError: (error: Error) => setProfileError(error.message),
  })

  const passwordMutation = useMutation({
    mutationFn: () => api.users.updatePassword({ currentPassword, newPassword }),
    onSuccess: () => {
      toast.success('Senha atualizada.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordError('')
    },
    onError: (error: Error) => setPasswordError(error.message),
  })

  const saveCategory = useMutation({
    mutationFn: async () => {
      if (categoryName.trim().length < 2) throw new Error('Informe o nome da categoria.')
      if (editingCategory) {
        return api.categories.update(editingCategory.id, {
          name: categoryName.trim(),
          bucket: categoryBucket,
          color: categoryColor,
        })
      }
      return api.categories.create({
        name: categoryName.trim(),
        kind: categoryKind,
        bucket: categoryBucket,
        color: categoryColor,
      })
    },
    onSuccess: () => {
      toast.success(editingCategory ? 'Categoria atualizada.' : 'Categoria criada.')
      setCategoryModal(false)
      setEditingCategory(null)
      void queryClient.invalidateQueries({ queryKey: ['categories'] })
      void queryClient.invalidateQueries({ queryKey: ['transactions'] })
    },
    onError: (error: Error) => setCategoryError(error.message),
  })

  const deleteCategory = useMutation({
    mutationFn: (id: string) => api.categories.remove(id),
    onSuccess: () => {
      toast.success('Categoria removida.')
      setDeletingCategory(null)
      void queryClient.invalidateQueries({ queryKey: ['categories'] })
      void queryClient.invalidateQueries({ queryKey: ['transactions'] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const deleteAccount = useMutation({
    mutationFn: api.users.deleteMe,
    onSuccess: () => {
      toast.success('Conta removida. Até logo!')
      logout()
      navigate('/login', { replace: true })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  return (
    <div className="space-y-5">
      <PageHeader title="Configurações" description="Sua conta, suas categorias e os dados públicos que alimentam o painel." />

      <Card className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Avatar name={user?.name ?? 'Conta'} size={44} />
          <div>
            <div className="flex items-center gap-2">
              <p className="font-semibold">{user?.name}</p>
              {user?.role === 'admin' ? <Badge tone="accent">admin</Badge> : null}
            </div>
            <p className="text-sm text-ink-500">{user?.email}</p>
          </div>
        </div>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'profile', label: 'Perfil' },
            { value: 'security', label: 'Segurança' },
            { value: 'categories', label: 'Categorias' },
            { value: 'account', label: 'Conta' },
          ]}
        />
      </Card>

      {tab === 'profile' ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <div className="flex items-center gap-2">
              <UserRound size={18} className="text-brand-600" />
              <h2 className="text-base font-semibold">Dados pessoais</h2>
            </div>
            <form
              className="mt-4 space-y-4"
              onSubmit={(event: FormEvent) => {
                event.preventDefault()
                setProfileError('')
                profileMutation.mutate()
              }}
            >
              <Field label="Nome" htmlFor="settings-name">
                <Input id="settings-name" value={name} onChange={(event) => setName(event.target.value)} required />
              </Field>
              <Field label="E-mail" hint="O e-mail é usado para login e não pode ser alterado aqui.">
                <Input value={user?.email ?? ''} disabled />
              </Field>
              {profileError ? (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{profileError}</p>
              ) : null}
              <Button type="submit" disabled={profileMutation.isPending || name.trim() === user?.name}>
                {profileMutation.isPending ? 'Salvando…' : 'Salvar alterações'}
              </Button>
            </form>
          </Card>

          <Card className="h-fit p-5">
            <h2 className="text-base font-semibold">Privacidade</h2>
            <ul className="mt-3 space-y-2 text-sm text-ink-600">
              <li className="flex gap-2">
                <Lock size={15} className="mt-0.5 shrink-0 text-brand-600" /> A API guarda apenas os números que você
                cadastra.
              </li>
              <li className="flex gap-2">
                <Coins size={15} className="mt-0.5 shrink-0 text-brand-600" /> Simulações, gráficos e exportações rodam
                no navegador.
              </li>
              <li className="flex gap-2">
                <ArrowLeftRight size={15} className="mt-0.5 shrink-0 text-brand-600" /> Extratos CSV são lidos localmente
                antes de qualquer envio.
              </li>
            </ul>
          </Card>
        </div>
      ) : null}

      {tab === 'security' ? (
        <Card className="max-w-xl p-5">
          <div className="flex items-center gap-2">
            <Lock size={18} className="text-brand-600" />
            <h2 className="text-base font-semibold">Alterar senha</h2>
          </div>
          <form
            className="mt-4 space-y-4"
            onSubmit={(event: FormEvent) => {
              event.preventDefault()
              setPasswordError('')
              if (newPassword.length < 8) {
                setPasswordError('A nova senha deve ter pelo menos 8 caracteres.')
                return
              }
              if (newPassword !== confirmPassword) {
                setPasswordError('As senhas não conferem.')
                return
              }
              passwordMutation.mutate()
            }}
          >
            <Field label="Senha atual" htmlFor="current-password">
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                required
              />
            </Field>
            <Field label="Nova senha" htmlFor="new-password" hint="Mínimo de 8 caracteres.">
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                minLength={8}
                required
              />
            </Field>
            <Field label="Confirmar nova senha" htmlFor="confirm-password">
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={8}
                required
              />
            </Field>
            {passwordError ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{passwordError}</p>
            ) : null}
            <Button type="submit" disabled={passwordMutation.isPending}>
              {passwordMutation.isPending ? 'Salvando…' : 'Atualizar senha'}
            </Button>
          </form>
        </Card>
      ) : null}

      {tab === 'categories' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink-500">
              A classificação 50-30-20 do painel usa o grupo de cada categoria.
            </p>
            <Button
              onClick={() => {
                setEditingCategory(null)
                setCategoryModal(true)
              }}
            >
              <Plus size={15} /> Nova categoria
            </Button>
          </div>

          {(['expense', 'income'] as TransactionType[]).map((kind) => (
            <Card key={kind} className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-ink-300/60 bg-canvas/60 px-4 py-2.5">
                <Tag size={15} className="text-brand-600" />
                <h2 className="text-sm font-semibold">{kind === 'expense' ? 'Despesas' : 'Receitas'}</h2>
                <span className="text-xs text-ink-400">{grouped[kind].length}</span>
              </div>
              {grouped[kind].length === 0 ? (
                <p className="px-4 py-6 text-sm text-ink-500">Nenhuma categoria de {kind === 'expense' ? 'despesa' : 'receita'}.</p>
              ) : (
                <div className="divide-y divide-ink-300/40">
                  {grouped[kind].map((category) => (
                    <div key={category.id} className="flex items-center gap-3 px-4 py-2.5">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: category.color }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink-800">{category.name}</p>
                        <p className="text-[11px] text-ink-400">
                          {BUCKET_LABELS[category.bucket]}
                          {category.isDefault ? ' · padrão' : ''}
                        </p>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditingCategory(category)
                            setCategoryModal(true)
                          }}
                          aria-label="Editar categoria"
                        >
                          <Pencil size={15} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeletingCategory(category)}
                          aria-label="Remover categoria"
                        >
                          <Trash2 size={15} className="text-red-500" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      ) : null}

      {tab === 'account' ? (
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Landmark size={18} className="text-brand-600" />
              <h2 className="text-base font-semibold">Dados públicos ao vivo</h2>
              <Badge tone="success">BCB / BrasilAPI</Badge>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg bg-canvas p-3">
                <p className="text-xs text-ink-500">Selic</p>
                <p className="text-lg font-semibold">{selic?.latest ? formatPercent(selic.latest.value, 2) : '—'}</p>
                <p className="text-[11px] text-ink-400">{selic?.latest ? formatDate(selic.latest.date) : 'indisponível'}</p>
              </div>
              <div className="rounded-lg bg-canvas p-3">
                <p className="text-xs text-ink-500">IPCA (12 meses)</p>
                <p className="text-lg font-semibold">{ipcaAnnual !== null ? formatPercent(ipcaAnnual, 2) : '—'}</p>
                <p className="text-[11px] text-ink-400">{ipca?.latest ? formatDate(ipca.latest.date) : 'indisponível'}</p>
              </div>
              {currency.slice(0, 2).map((quote) => (
                <div key={quote.pair} className="rounded-lg bg-canvas p-3">
                  <p className="text-xs text-ink-500">{quote.pair}</p>
                  <p className="text-lg font-semibold">
                    {quote.bid.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </p>
                  <p className={`text-[11px] ${quote.pctChange >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {quote.pctChange >= 0 ? '+' : ''}
                    {quote.pctChange.toFixed(2)}% hoje
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-400">
              <CalendarDays size={13} /> {holidays.length} feriados nacionais carregados para {new Date().getFullYear()}.
            </p>
          </Card>

          <Card className="border-red-200 p-5">
            <div className="flex items-center gap-2">
              <AlertTriangle size={18} className="text-red-600" />
              <h2 className="text-base font-semibold text-red-700">Excluir conta</h2>
            </div>
            <p className="mt-2 text-sm text-ink-600">
              Remove seu usuário, lançamentos, orçamentos, metas e projetos. Não é possível desfazer.
            </p>
            <Button variant="danger" className="mt-4" onClick={() => setDeleteAccountOpen(true)}>
              <Trash2 size={15} /> Excluir minha conta
            </Button>
          </Card>
        </div>
      ) : null}

      <Modal
        open={categoryModal}
        onClose={() => {
          setCategoryModal(false)
          setEditingCategory(null)
        }}
        title={editingCategory ? 'Editar categoria' : 'Nova categoria'}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setCategoryModal(false)
                setEditingCategory(null)
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" form="category-form" disabled={saveCategory.isPending}>
              {saveCategory.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
          </>
        }
      >
        <form
          id="category-form"
          className="space-y-4"
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            saveCategory.mutate()
          }}
        >
          <Field label="Nome" htmlFor="category-name">
            <Input
              id="category-name"
              value={categoryName}
              onChange={(event) => setCategoryName(event.target.value)}
              placeholder="Ex.: Assinaturas, Academia…"
              required
            />
          </Field>

          {!editingCategory ? (
            <Field label="Tipo">
              <Select value={categoryKind} onChange={(event) => setCategoryKind(event.target.value as TransactionType)}>
                <option value="expense">Despesa</option>
                <option value="income">Receita</option>
              </Select>
            </Field>
          ) : null}

          <Field label="Grupo 50-30-20">
            <Select value={categoryBucket} onChange={(event) => setCategoryBucket(event.target.value as Bucket)}>
              <option value="needs">Necessidades (50%)</option>
              <option value="wants">Desejos (30%)</option>
              <option value="savings">Poupança e dívidas (20%)</option>
            </Select>
          </Field>

          <Field label="Cor" htmlFor="category-color">
            <div className="flex items-center gap-2">
              <span className="grid h-10 w-10 place-items-center rounded-lg border border-ink-300 bg-white">
                <span className="h-5 w-5 rounded-full" style={{ backgroundColor: categoryColor }} />
              </span>
              <Input
                id="category-color"
                type="color"
                value={categoryColor}
                onChange={(event) => setCategoryColor(event.target.value)}
                className="h-10 w-16 cursor-pointer p-1"
              />
              <span className="inline-flex items-center gap-1 text-xs text-ink-400">
                <Palette size={13} /> Usada nos gráficos
              </span>
            </div>
          </Field>

          {categoryError ? (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{categoryError}</p>
          ) : null}
        </form>
      </Modal>

      <Modal
        open={Boolean(deletingCategory)}
        onClose={() => setDeletingCategory(null)}
        title="Remover categoria"
        description={deletingCategory ? `A categoria "${deletingCategory.name}" será removida.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeletingCategory(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => deletingCategory && deleteCategory.mutate(deletingCategory.id)}
              disabled={deleteCategory.isPending}
            >
              Remover
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">
          Lançamentos existentes que usam esta categoria precisam ser reclassificados antes da remoção.
        </p>
      </Modal>

      <Modal
        open={deleteAccountOpen}
        onClose={() => setDeleteAccountOpen(false)}
        title="Excluir conta"
        description="Todos os seus dados serão apagados permanentemente."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteAccountOpen(false)}>
              Manter conta
            </Button>
            <Button variant="danger" onClick={() => deleteAccount.mutate()} disabled={deleteAccount.isPending}>
              {deleteAccount.isPending ? 'Excluindo…' : 'Confirmar exclusão'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">
          Esta ação é definitiva. Exporte seus lançamentos em Excel ou PDF antes de continuar, se precisar do histórico.
        </p>
      </Modal>
    </div>
  )
}
