import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowDownCircle,
  ArrowUpCircle,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { currentMonth, formatCurrency, formatDate } from '@/lib/format'
import { summarize } from '@/lib/finance'
import { exportReportPdf, exportTransactionsToXlsx } from '@/lib/export'
import { canExportData, EXPORT_UPGRADE_HINT } from '@/lib/catalog'
import { useAuth } from '@/stores/auth'
import { usePlanAccess } from '@/hooks/usePlanAccess'
import type { Transaction } from '@/types'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
} from '@/components/ui'
import { MonthPicker } from '@/components/MonthPicker'
import { TransactionFormModal } from '@/pages/TransactionFormModal'
import { ImportCsvModal } from '@/pages/ImportCsvModal'

interface SavedFilters {
  type?: string
  status?: string
  categoryId?: string
  kind?: string
  search?: string
}

function filtersKey(userId: string | undefined): string {
  return `kalisto.tx.filters.${userId ?? 'anon'}`
}

function readSavedFilters(userId: string | undefined): SavedFilters {
  try {
    const raw = localStorage.getItem(filtersKey(userId))
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as SavedFilters) : {}
  } catch {
    return {}
  }
}

export function Transactions() {
  const queryClient = useQueryClient()
  const user = useAuth((state) => state.user)
  const { data: planAccess } = usePlanAccess()
  const canExport = planAccess
    ? planAccess.resources.exportData === true
    : canExportData(user?.plan)
  const [params, setParams] = useSearchParams()
  const saved = useMemo(() => readSavedFilters(user?.id), [user?.id])
  const searchRef = useRef<HTMLInputElement>(null)
  const [month, setMonth] = useState(currentMonth())
  const [typeFilter, setTypeFilter] = useState(saved.type ?? '')
  const [statusFilter, setStatusFilter] = useState(saved.status ?? '')
  const [categoryFilter, setCategoryFilter] = useState(saved.categoryId ?? '')
  const [kindFilter, setKindFilter] = useState(saved.kind ?? '')
  const [search, setSearch] = useState(saved.search ?? '')
  const deferredSearch = useDeferredValue(search)

  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [deleting, setDeleting] = useState<Transaction | null>(null)
  const [deleteGroup, setDeleteGroup] = useState(false)

  const filters = {
    month,
    type: typeFilter || undefined,
    status: statusFilter || undefined,
    categoryId: categoryFilter || undefined,
    search: deferredSearch.trim() || undefined,
  }

  const { data: transactions = [], isLoading } = useQuery({
    queryKey: ['transactions', filters],
    queryFn: () => api.transactions.list(filters),
  })

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: api.categories.list,
  })

  const filtered = useMemo(
    () => (kindFilter ? transactions.filter((item) => item.kind === kindFilter) : transactions),
    [transactions, kindFilter],
  )

  const summary = useMemo(() => summarize(filtered), [filtered])
  const hasActiveFilters = Boolean(typeFilter || statusFilter || categoryFilter || kindFilter || search.trim())
  const isDemoActive = transactions.some((transaction) => transaction.isDemo)

  useEffect(() => {
    try {
      const payload: SavedFilters = {
        type: typeFilter,
        status: statusFilter,
        categoryId: categoryFilter,
        kind: kindFilter,
        search,
      }
      localStorage.setItem(filtersKey(user?.id), JSON.stringify(payload))
    } catch {
      // Sem localStorage: filtros valem só nesta sessão.
    }
  }, [typeFilter, statusFilter, categoryFilter, kindFilter, search, user?.id])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/') return
      const target = event.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return
      if (formOpen || importOpen) return
      event.preventDefault()
      searchRef.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [formOpen, importOpen])

  useEffect(() => {
    if (params.get('novo') === '1') {
      setEditing(null)
      setFormOpen(true)
      const next = new URLSearchParams(params)
      next.delete('novo')
      setParams(next, { replace: true })
    } else if (params.get('importar') === '1') {
      setImportOpen(true)
      const next = new URLSearchParams(params)
      next.delete('importar')
      setParams(next, { replace: true })
    }
  }, [params, setParams])

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['transactions'] })
    void queryClient.invalidateQueries({ queryKey: ['transactions-range'] })
    void queryClient.invalidateQueries({ queryKey: ['budgets'] })
    void queryClient.invalidateQueries({ queryKey: ['goals'] })
    void queryClient.invalidateQueries({ queryKey: ['projects'] })
    void queryClient.invalidateQueries({ queryKey: ['users', 'streak'] })
  }

  function clearFilters() {
    setTypeFilter('')
    setStatusFilter('')
    setCategoryFilter('')
    setKindFilter('')
    setSearch('')
  }

  const demoMutation = useMutation({
    mutationFn: api.users.addDemo,
    onSuccess: (result) => {
      toast.success(
        `Dados de exemplo carregados: ${result.transactions} lançamentos${result.budgets ? `, ${result.budgets} orçamentos` : ''}${result.goals ? `, ${result.goals} metas` : ''}.`,
      )
      invalidate()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const clearDemoMutation = useMutation({
    mutationFn: api.users.clearDemo,
    onSuccess: () => {
      toast.success('Dados de exemplo removidos.')
      invalidate()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'paid' | 'pending' }) =>
      api.transactions.setStatus(id, status),
    onSuccess: () => {
      toast.success('Status atualizado.')
      invalidate()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const deleteMutation = useMutation({
    mutationFn: ({ id, removeGroup }: { id: string; removeGroup: boolean }) =>
      api.transactions.remove(id, removeGroup),
    onSuccess: () => {
      toast.success(deleteGroup ? 'Lançamento e parcelas removidos.' : 'Lançamento removido.')
      setDeleting(null)
      setDeleteGroup(false)
      invalidate()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  function startEdit(transaction: Transaction) {
    setEditing(transaction)
    setFormOpen(true)
  }

  function startCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Lançamentos"
        description="Registre receitas e despesas com categoria, data, natureza e status."
        actions={
          <>
            <MonthPicker month={month} onChange={setMonth} />
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <Upload size={15} /> Importar CSV
            </Button>
            <Button onClick={startCreate}>
              <Plus size={15} /> Novo
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="flex items-center gap-3 p-3.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
            <ArrowUpCircle size={17} />
          </span>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-ink-500">Receitas pagas</p>
            <p className="text-base font-semibold tabular-nums">{formatCurrency(summary.income)}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-3.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-red-100 text-red-700">
            <ArrowDownCircle size={17} />
          </span>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-ink-500">Despesas pagas</p>
            <p className="text-base font-semibold tabular-nums">{formatCurrency(summary.expense)}</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-3.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-100 text-brand-700">
            <CheckCircle2 size={17} />
          </span>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-ink-500">Saldo</p>
            <p className={`text-base font-semibold tabular-nums ${summary.balance < 0 ? 'text-red-600' : ''}`}>
              {formatCurrency(summary.balance)}
            </p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 p-3.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-amber-100 text-amber-800">
            <RotateCcw size={17} />
          </span>
          <div>
            <p className="text-[11px] uppercase tracking-wide text-ink-500">Pendentes</p>
            <p className="text-base font-semibold tabular-nums">{formatCurrency(summary.pendingExpense)}</p>
          </div>
        </Card>
      </div>

      <Card className="p-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[minmax(180px,1fr)_152px_162px_195px_155px_auto]">
          <div className="relative sm:col-span-2 lg:col-span-1 xl:col-span-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <Input
              ref={searchRef}
              className="pl-9 pr-9"
              placeholder="Buscar por descrição…  (atalho: /)"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Limpar busca"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-400 hover:text-ink-700"
              >
                <X size={14} />
              </button>
            ) : null}
          </div>
          <Select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label="Tipo">
            <option value="">Todos os tipos</option>
            <option value="income">Receitas</option>
            <option value="expense">Despesas</option>
          </Select>
          <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Status">
            <option value="">Todos os status</option>
            <option value="paid">Pagos</option>
            <option value="pending">Pendentes</option>
          </Select>
          <Select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            aria-label="Categoria"
          >
            <option value="">Todas as categorias</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          <Select value={kindFilter} onChange={(event) => setKindFilter(event.target.value)} aria-label="Natureza">
            <option value="">Fixa e variável</option>
            <option value="fixed">Fixa</option>
            <option value="variable">Variável</option>
          </Select>
          <div className="flex gap-1">
            <Button
              variant="secondary"
              size="icon"
              onClick={() => exportTransactionsToXlsx(filtered, month, user?.plan, canExport)}
              disabled={!canExport || filtered.length === 0}
              aria-label="Exportar Excel"
              title={canExport ? 'Exportar Excel' : EXPORT_UPGRADE_HINT}
            >
              <Download size={15} />
            </Button>
            <Button
              variant="secondary"
              size="icon"
              onClick={() =>
                exportReportPdf(
                  { month, summary, transactions: filtered, byCategory: [], budgets: [] },
                  user?.plan,
                  canExport,
                )
              }
              disabled={!canExport || filtered.length === 0}
              aria-label="Exportar PDF"
              title={canExport ? 'Exportar PDF' : EXPORT_UPGRADE_HINT}
            >
              <FileText size={15} />
            </Button>
          </div>
        </div>
      </Card>

      {hasActiveFilters ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-ink-500">Filtros ativos:</span>
          {typeFilter ? (
            <button type="button" onClick={() => setTypeFilter('')} className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-1 text-[11px] font-medium text-brand-800 hover:bg-brand-200">
              {typeFilter === 'income' ? 'Receitas' : 'Despesas'} <X size={11} />
            </button>
          ) : null}
          {statusFilter ? (
            <button type="button" onClick={() => setStatusFilter('')} className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-1 text-[11px] font-medium text-brand-800 hover:bg-brand-200">
              {statusFilter === 'paid' ? 'Pagos' : 'Pendentes'} <X size={11} />
            </button>
          ) : null}
          {kindFilter ? (
            <button type="button" onClick={() => setKindFilter('')} className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-1 text-[11px] font-medium text-brand-800 hover:bg-brand-200">
              {kindFilter === 'fixed' ? 'Fixo' : 'Variável'} <X size={11} />
            </button>
          ) : null}
          {categoryFilter ? (
            <button type="button" onClick={() => setCategoryFilter('')} className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-1 text-[11px] font-medium text-brand-800 hover:bg-brand-200">
              {categories.find((category) => category.id === categoryFilter)?.name ?? 'Categoria'} <X size={11} />
            </button>
          ) : null}
          {search.trim() ? (
            <button type="button" onClick={() => setSearch('')} className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-1 text-[11px] font-medium text-brand-800 hover:bg-brand-200">
              “{search.trim()}” <X size={11} />
            </button>
          ) : null}
          <button type="button" onClick={clearFilters} className="text-xs font-medium text-brand-700 underline">
            Limpar filtros
          </button>
        </div>
      ) : null}

      {isDemoActive ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent-200 bg-accent-50 px-3 py-2 text-sm text-accent-800">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles size={15} /> Você está vendo dados de exemplo (fictícios).
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => clearDemoMutation.mutate()}
            disabled={clearDemoMutation.isPending}
          >
            {clearDemoMutation.isPending ? 'Limpando…' : 'Limpar dados de exemplo'}
          </Button>
        </div>
      ) : null}

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3, 4].map((index) => (
              <Skeleton key={index} className="h-11" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<ArrowDownCircle size={22} />}
              title={hasActiveFilters ? 'Nenhum lançamento encontrado' : 'Seu mês está em branco'}
              description={
                hasActiveFilters
                  ? 'Ajuste ou limpe os filtros para ver seus lançamentos.'
                  : 'Importe seu extrato ou lance um gasto de hoje — o arquivo é lido no seu navegador.'
              }
              action={
                hasActiveFilters ? (
                  <Button size="sm" variant="secondary" onClick={clearFilters}>
                    Limpar filtros
                  </Button>
                ) : (
                  <>
                    <Button size="sm" onClick={startCreate}>
                      <Plus size={14} /> Lançar gasto de hoje
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setImportOpen(true)}>
                      <Upload size={14} /> Importar extrato
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => demoMutation.mutate()}
                      disabled={demoMutation.isPending}
                    >
                      <Sparkles size={14} /> {demoMutation.isPending ? 'Carregando…' : 'Ver com dados de exemplo'}
                    </Button>
                  </>
                )
              }
            />
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-ink-300/60 bg-canvas/70 text-xs uppercase tracking-wide text-ink-500">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Data</th>
                    <th className="px-4 py-2.5 font-medium">Descrição</th>
                    <th className="px-4 py-2.5 font-medium">Categoria</th>
                    <th className="px-4 py-2.5 font-medium">Natureza</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 text-right font-medium">Valor</th>
                    <th className="px-4 py-2.5 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-300/40">
                  {filtered.map((transaction) => (
                    <tr key={transaction.id} className="hover:bg-canvas/60">
                      <td className="whitespace-nowrap px-4 py-2.5 text-ink-600">{formatDate(transaction.date)}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-medium text-ink-800">{transaction.title}</p>
                          {transaction.installmentTotal && transaction.installmentIndex ? (
                            <Badge tone="info">
                              Parcela {transaction.installmentIndex}/{transaction.installmentTotal}
                            </Badge>
                          ) : null}
                          {transaction.isDemo ? <Badge tone="accent">Exemplo</Badge> : null}
                        </div>
                        {transaction.description ? (
                          <p className="text-xs text-ink-400">{transaction.description}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5 text-ink-600">{transaction.categoryName}</td>
                      <td className="px-4 py-2.5">
                        <Badge tone="neutral">{transaction.kind === 'fixed' ? 'Fixo' : 'Variável'}</Badge>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge tone={transaction.status === 'paid' ? 'success' : 'warning'}>
                          {transaction.status === 'paid' ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                          {transaction.status === 'paid' ? 'Pago' : 'Pendente'}
                        </Badge>
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-2.5 text-right font-medium tabular-nums ${
                          transaction.type === 'income' ? 'text-brand-700' : 'text-red-600'
                        }`}
                      >
                        {transaction.type === 'income' ? '+' : '−'} {formatCurrency(transaction.amount)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title={transaction.status === 'paid' ? 'Marcar como pendente' : 'Marcar como pago'}
                            onClick={() =>
                              statusMutation.mutate({
                                id: transaction.id,
                                status: transaction.status === 'paid' ? 'pending' : 'paid',
                              })
                            }
                          >
                            {transaction.status === 'paid' ? <RotateCcw size={15} /> : <CheckCircle2 size={15} />}
                          </Button>
                          <Button variant="ghost" size="icon" title="Editar" onClick={() => startEdit(transaction)}>
                            <Pencil size={15} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Remover"
                            onClick={() => {
                              setDeleteGroup(false)
                              setDeleting(transaction)
                            }}
                          >
                            <Trash2 size={15} className="text-red-500" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-ink-300/40 md:hidden">
              {filtered.map((transaction) => (
                <div key={transaction.id} className="space-y-2 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate font-medium text-ink-800">{transaction.title}</p>
                        {transaction.installmentTotal && transaction.installmentIndex ? (
                          <Badge tone="info">
                            {transaction.installmentIndex}/{transaction.installmentTotal}
                          </Badge>
                        ) : null}
                        {transaction.isDemo ? <Badge tone="accent">Exemplo</Badge> : null}
                      </div>
                      <p className="text-xs text-ink-400">
                        {transaction.categoryName} · {formatDate(transaction.date)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 font-medium tabular-nums ${
                        transaction.type === 'income' ? 'text-brand-700' : 'text-red-600'
                      }`}
                    >
                      {transaction.type === 'income' ? '+' : '−'} {formatCurrency(transaction.amount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <Badge tone={transaction.status === 'paid' ? 'success' : 'warning'}>
                      {transaction.status === 'paid' ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                      {transaction.status === 'paid' ? 'Pago' : 'Pendente'}
                    </Badge>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          statusMutation.mutate({
                            id: transaction.id,
                            status: transaction.status === 'paid' ? 'pending' : 'paid',
                          })
                        }
                        aria-label="Alternar status"
                      >
                        {transaction.status === 'paid' ? <RotateCcw size={15} /> : <CheckCircle2 size={15} />}
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => startEdit(transaction)} aria-label="Editar">
                        <Pencil size={15} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setDeleteGroup(false)
                          setDeleting(transaction)
                        }}
                        aria-label="Remover"
                      >
                        <Trash2 size={15} className="text-red-500" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      <TransactionFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        categories={categories}
        month={month}
        transaction={editing}
        onSaved={invalidate}
      />

      <ImportCsvModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        categories={categories}
        onDone={invalidate}
      />

      <Modal
        open={Boolean(deleting)}
        onClose={() => {
          setDeleting(null)
          setDeleteGroup(false)
        }}
        title="Remover lançamento"
        description={deleting ? `"${deleting.title}" será removido definitivamente.` : undefined}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setDeleting(null)
                setDeleteGroup(false)
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => deleting && deleteMutation.mutate({ id: deleting.id, removeGroup: deleteGroup })}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? 'Removendo…' : 'Remover'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">
          Essa ação não pode ser desfeita. Relatórios já exportados não são alterados.
        </p>
        {deleting?.installmentGroupId ? (
          <label className="mt-3 flex items-start gap-2 rounded-lg border border-ink-300/70 bg-canvas/60 p-3 text-sm text-ink-700">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-[#0e7c66]"
              checked={deleteGroup}
              onChange={(event) => setDeleteGroup(event.target.checked)}
            />
            <span>
              Remover todas as parcelas deste parcelamento
              {deleting.installmentTotal ? ` (${deleting.installmentTotal}x)` : ''}.
            </span>
          </label>
        ) : null}
      </Modal>
    </div>
  )
}
