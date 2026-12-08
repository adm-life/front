import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowDownCircle,
  ArrowUpCircle,
  CheckCircle2,
  Download,
  FileText,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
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

export function Transactions() {
  const queryClient = useQueryClient()
  const user = useAuth((state) => state.user)
  const { data: planAccess } = usePlanAccess()
  const canExport = planAccess
    ? planAccess.resources.exportData === true
    : canExportData(user?.plan)
  const [params, setParams] = useSearchParams()
  const [month, setMonth] = useState(currentMonth())
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [kindFilter, setKindFilter] = useState('')
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)

  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [deleting, setDeleting] = useState<Transaction | null>(null)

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

  useEffect(() => {
    if (params.get('novo') === '1') {
      setEditing(null)
      setFormOpen(true)
      const next = new URLSearchParams(params)
      next.delete('novo')
      setParams(next, { replace: true })
    }
  }, [params, setParams])

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ['transactions'] })
    void queryClient.invalidateQueries({ queryKey: ['transactions-range'] })
    void queryClient.invalidateQueries({ queryKey: ['budgets'] })
  }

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
    mutationFn: (id: string) => api.transactions.remove(id),
    onSuccess: () => {
      toast.success('Lançamento removido.')
      setDeleting(null)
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
              className="pl-9"
              placeholder="Buscar por descrição…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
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
              title="Nenhum lançamento encontrado"
              description="Ajuste os filtros ou registre um novo lançamento para este mês."
              action={
                <Button size="sm" onClick={startCreate}>
                  <Plus size={14} /> Novo lançamento
                </Button>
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
                        <p className="font-medium text-ink-800">{transaction.title}</p>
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
                            onClick={() => setDeleting(transaction)}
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
                      <p className="truncate font-medium text-ink-800">{transaction.title}</p>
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
                      <Button variant="ghost" size="icon" onClick={() => setDeleting(transaction)} aria-label="Remover">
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
        onClose={() => setDeleting(null)}
        title="Remover lançamento"
        description={deleting ? `"${deleting.title}" será removido definitivamente.` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => deleting && deleteMutation.mutate(deleting.id)}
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
      </Modal>
    </div>
  )
}
