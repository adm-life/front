import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { parseAmount } from '@/lib/csv'
import { currentMonth, formatCurrency, monthLabel, todayISO } from '@/lib/format'
import type { Category, Transaction, TransactionInput, TransactionKind, TransactionStatus, TransactionType } from '@/types'
import { Button, Field, Input, Modal, Select, Textarea } from '@/components/ui'

export function TransactionFormModal({
  open,
  onClose,
  categories,
  month,
  transaction,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  categories: Category[]
  month: string
  transaction: Transaction | null
  onSaved: () => void
}) {
  const [type, setType] = useState<TransactionType>('expense')
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [date, setDate] = useState(todayISO())
  const [kind, setKind] = useState<TransactionKind>('variable')
  const [status, setStatus] = useState<TransactionStatus>('paid')
  const [description, setDescription] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const availableCategories = useMemo(
    () => categories.filter((category) => category.kind === type),
    [categories, type],
  )

  useEffect(() => {
    if (!open) return
    setError('')
    if (transaction) {
      setType(transaction.type)
      setTitle(transaction.title)
      setAmount(String(transaction.amount).replace('.', ','))
      setCategoryId(transaction.categoryId)
      setDate(transaction.date.slice(0, 10))
      setKind(transaction.kind)
      setStatus(transaction.status)
      setDescription(transaction.description ?? '')
      setNotes(transaction.notes ?? '')
    } else {
      setType('expense')
      setTitle('')
      setAmount('')
      setDate(month === currentMonth() ? todayISO() : `${month}-01`)
      setKind('variable')
      setStatus('paid')
      setDescription('')
      setNotes('')
      const first = categories.find((category) => category.kind === 'expense')
      setCategoryId(first?.id ?? '')
    }
  }, [open, transaction, month, categories])

  useEffect(() => {
    if (!availableCategories.some((category) => category.id === categoryId)) {
      setCategoryId(availableCategories[0]?.id ?? '')
    }
  }, [availableCategories, categoryId])

  const parsedAmount = parseAmount(amount)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')

    if (!title.trim()) {
      setError('Informe uma descrição.')
      return
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Informe um valor maior que zero.')
      return
    }
    if (!categoryId) {
      setError('Selecione uma categoria.')
      return
    }
    if (!date) {
      setError('Informe a data.')
      return
    }

    const input: TransactionInput = {
      type,
      amount: Math.abs(parsedAmount),
      title: title.trim(),
      description: description.trim() || null,
      categoryId,
      date,
      kind,
      status,
      notes: notes.trim() || null,
    }

    setSaving(true)
    try {
      if (transaction) {
        await api.transactions.update(transaction.id, input)
        toast.success('Lançamento atualizado.')
      } else {
        await api.transactions.create(input)
        toast.success('Lançamento adicionado.')
      }
      onSaved()
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={transaction ? 'Editar lançamento' : 'Novo lançamento'}
      description={monthLabel(month)}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form="transaction-form" disabled={saving}>
            {saving ? 'Salvando…' : transaction ? 'Salvar alterações' : 'Adicionar'}
          </Button>
        </>
      }
    >
      <form id="transaction-form" className="space-y-4" onSubmit={onSubmit}>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setType('expense')}
            className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
              type === 'expense'
                ? 'border-red-300 bg-red-50 text-red-700'
                : 'border-ink-300 bg-surface text-ink-600 hover:bg-canvas'
            }`}
          >
            Despesa
          </button>
          <button
            type="button"
            onClick={() => setType('income')}
            className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
              type === 'income'
                ? 'border-brand-300 bg-brand-50 text-brand-700'
                : 'border-ink-300 bg-surface text-ink-600 hover:bg-canvas'
            }`}
          >
            Receita
          </button>
        </div>

        <Field label="Descrição" htmlFor="title">
          <Input
            id="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={type === 'expense' ? 'Mercado, aluguel, internet…' : 'Salário, freelance…'}
            required
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Valor" htmlFor="amount" hint={Number.isFinite(parsedAmount) ? formatCurrency(Math.abs(parsedAmount)) : 'Ex.: 1.250,90'}>
            <Input
              id="amount"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0,00"
              required
            />
          </Field>
          <Field label="Data" htmlFor="date">
            <Input id="date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Categoria" htmlFor="category">
            <Select id="category" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              {availableCategories.length === 0 ? <option value="">Nenhuma categoria</option> : null}
              {availableCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Natureza" htmlFor="kind">
            <Select id="kind" value={kind} onChange={(event) => setKind(event.target.value as TransactionKind)}>
              <option value="variable">Variável</option>
              <option value="fixed">Fixo</option>
            </Select>
          </Field>
        </div>

        <Field label="Status" htmlFor="status">
          <Select id="status" value={status} onChange={(event) => setStatus(event.target.value as TransactionStatus)}>
            <option value="paid">Pago</option>
            <option value="pending">Pendente</option>
          </Select>
        </Field>

        <Field label="Descrição complementar" htmlFor="description">
          <Input
            id="description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Opcional"
          />
        </Field>

        <Field label="Observações" htmlFor="notes">
          <Textarea
            id="notes"
            rows={2}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Opcional"
          />
        </Field>

        {availableCategories.length === 0 ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Crie uma categoria de {type === 'expense' ? 'despesa' : 'receita'} em Configurações para continuar.
          </p>
        ) : null}

        {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      </form>
    </Modal>
  )
}
