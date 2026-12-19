import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { parseAmount } from '@/lib/csv'
import { currentMonth, formatCurrency, monthLabel, todayISO } from '@/lib/format'
import type { Category, Transaction, TransactionInput, TransactionKind, TransactionStatus, TransactionType } from '@/types'
import { Button, Field, Input, Modal, Select, Switch, Textarea } from '@/components/ui'

interface Touched {
  title?: boolean
  amount?: boolean
  categoryId?: boolean
  date?: boolean
  installments?: boolean
}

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
  const formRef = useRef<HTMLFormElement>(null)
  const saveAndNewRef = useRef(false)
  const [type, setType] = useState<TransactionType>('expense')
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [date, setDate] = useState(todayISO())
  const [kind, setKind] = useState<TransactionKind>('variable')
  const [status, setStatus] = useState<TransactionStatus>('pending')
  const [description, setDescription] = useState('')
  const [notes, setNotes] = useState('')
  const [installmentOn, setInstallmentOn] = useState(false)
  const [installments, setInstallments] = useState('2')
  const [touched, setTouched] = useState<Touched>({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const availableCategories = useMemo(
    () => categories.filter((category) => category.kind === type),
    [categories, type],
  )

  const parsedAmount = parseAmount(amount)
  const installmentCount = Math.max(1, Math.min(60, Math.round(parseAmount(installments) || 0)))
  const isInstallmentPurchase = !transaction && installmentOn && type === 'expense' && installmentCount > 1

  const fieldErrors = useMemo(() => {
    const errors: Record<string, string> = {}
    if (!title.trim()) errors['title'] = 'Informe uma descrição, como “Mercado” ou “Salário”.'
    if (!Number.isFinite(parsedAmount) || parsedAmount === 0 || Math.abs(parsedAmount) <= 0) {
      errors['amount'] = 'Informe um valor maior que zero.'
    }
    if (!categoryId) errors['categoryId'] = 'Selecione uma categoria.'
    if (!date) errors['date'] = 'Informe a data.'
    if (installmentOn && !transaction && type === 'expense') {
      const raw = parseAmount(installments)
      if (!Number.isFinite(raw) || raw < 2 || raw > 60 || Math.floor(raw) !== raw) {
        errors['installments'] = 'Escolha de 2 a 60 parcelas.'
      }
    }
    return errors
  }, [title, parsedAmount, categoryId, date, installmentOn, transaction, type, installments])

  useEffect(() => {
    if (!open) return
    setError('')
    setTouched({})
    setInstallmentOn(false)
    setInstallments('2')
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
      // Padrão inteligente: pendente até você confirmar o pagamento.
      setStatus('pending')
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

  function handleAmountChange(value: string) {
    // O sinal digitado ajuda a inferir o tipo: "-" despesa, "+" receita.
    const trimmed = value.trimStart()
    if (trimmed.startsWith('-')) setType('expense')
    else if (trimmed.startsWith('+')) setType('income')
    setAmount(value)
  }

  function resetForAnother() {
    setTitle('')
    setAmount('')
    setDescription('')
    setNotes('')
    setInstallmentOn(false)
    setInstallments('2')
    setTouched({})
    setError('')
    // Mantém tipo, data, categoria, natureza e status para lançar em série.
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setTouched({ title: true, amount: true, categoryId: true, date: true, installments: true })

    if (Object.keys(fieldErrors).length > 0) return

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
      ...(isInstallmentPurchase ? { installments: installmentCount } : {}),
    }

    const saveAndNew = saveAndNewRef.current && !transaction
    saveAndNewRef.current = false

    setSaving(true)
    try {
      if (transaction) {
        await api.transactions.update(transaction.id, input)
        toast.success('Lançamento atualizado.')
      } else if (isInstallmentPurchase) {
        const created = await api.transactions.create(input)
        toast.success(
          `Compra parcelada em ${installmentCount}x: ${created.installmentsCreated ?? installmentCount} parcelas criadas.`,
        )
      } else {
        await api.transactions.create(input)
        toast.success('Lançamento adicionado.')
      }
      onSaved()
      if (saveAndNew) {
        resetForAnother()
      } else {
        onClose()
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  const showError = (key: keyof Touched) => (touched[key] ? fieldErrors[key] : undefined)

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
          {!transaction ? (
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={() => {
                saveAndNewRef.current = true
                formRef.current?.requestSubmit()
              }}
            >
              Salvar e adicionar outro
            </Button>
          ) : null}
          <Button
            type="submit"
            form="transaction-form"
            disabled={saving}
            onClick={() => {
              saveAndNewRef.current = false
            }}
          >
            {saving ? 'Salvando…' : transaction ? 'Salvar alterações' : isInstallmentPurchase ? 'Adicionar parcelas' : 'Adicionar'}
          </Button>
        </>
      }
    >
      <form ref={formRef} id="transaction-form" className="space-y-4" onSubmit={onSubmit} noValidate>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setType('expense')}
            aria-pressed={type === 'expense'}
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
            aria-pressed={type === 'income'}
            className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
              type === 'income'
                ? 'border-brand-300 bg-brand-50 text-brand-700'
                : 'border-ink-300 bg-surface text-ink-600 hover:bg-canvas'
            }`}
          >
            Receita
          </button>
        </div>

        <Field label="Descrição" htmlFor="title" error={showError('title')}>
          <Input
            id="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={() => setTouched((current) => ({ ...current, title: true }))}
            placeholder={type === 'expense' ? 'Mercado, aluguel, internet…' : 'Salário, freelance…'}
            aria-invalid={Boolean(showError('title'))}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={isInstallmentPurchase ? 'Valor total da compra' : 'Valor'}
            htmlFor="amount"
            error={showError('amount')}
            hint={
              isInstallmentPurchase && Number.isFinite(parsedAmount) && parsedAmount > 0 && installmentCount > 1
                ? `${installmentCount}x de aproximadamente ${formatCurrency(Math.abs(parsedAmount) / installmentCount)}`
                : Number.isFinite(parsedAmount) && parsedAmount !== 0
                  ? formatCurrency(Math.abs(parsedAmount))
                  : 'Ex.: 1.250,90 (use “-” para despesa ou “+” para receita)'
            }
          >
            <Input
              id="amount"
              inputMode="decimal"
              value={amount}
              onChange={(event) => handleAmountChange(event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, amount: true }))}
              placeholder="0,00"
              aria-invalid={Boolean(showError('amount'))}
            />
          </Field>
          <Field label="Data" htmlFor="date" error={showError('date')}>
            <Input
              id="date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, date: true }))}
              aria-invalid={Boolean(showError('date'))}
            />
          </Field>
        </div>

        {!transaction && type === 'expense' ? (
          <div className="rounded-lg border border-ink-300/70 bg-canvas/60 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-ink-800">É parcelado?</p>
                <p className="text-xs text-ink-500">
                  Gera as parcelas futuras automaticamente. A primeira segue o status; as demais ficam pendentes.
                </p>
              </div>
              <Switch checked={installmentOn} onChange={setInstallmentOn} label="É parcelado?" />
            </div>
            {installmentOn ? (
              <div className="mt-3">
                <Field label="Número de parcelas" htmlFor="installments" error={showError('installments')}>
                  <Input
                    id="installments"
                    inputMode="numeric"
                    value={installments}
                    onChange={(event) => setInstallments(event.target.value)}
                    onBlur={() => setTouched((current) => ({ ...current, installments: true }))}
                    aria-invalid={Boolean(showError('installments'))}
                  />
                </Field>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Categoria" htmlFor="category" error={showError('categoryId')}>
            <Select
              id="category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              onBlur={() => setTouched((current) => ({ ...current, categoryId: true }))}
            >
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
            <option value="pending">Pendente</option>
            <option value="paid">Pago</option>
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
