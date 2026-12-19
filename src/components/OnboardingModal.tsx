import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, FileSpreadsheet, Plus, Sparkles, Target } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { parseAmount } from '@/lib/csv'
import { formatCurrency, todayISO } from '@/lib/format'
import type { OnboardingDiagnosis } from '@/types'
import { useAuth } from '@/stores/auth'
import { Button, Field, Input, Modal, Select } from '@/components/ui'
import { OrbitRing } from '@/components/Orbit'

type Step = 'diagnosis' | 'choose' | 'launch' | 'import' | 'done'

function BoolChoice({
  label,
  value,
  onChange,
}: {
  label: string
  value: boolean | null
  onChange: (value: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-ink-300/70 bg-surface px-3 py-2.5">
      <p className="text-sm text-ink-800">{label}</p>
      <div className="flex shrink-0 gap-1">
        <button
          type="button"
          onClick={() => onChange(true)}
          aria-pressed={value === true}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
            value === true ? 'bg-brand-600 text-white' : 'border border-ink-300 text-ink-600 hover:bg-canvas'
          }`}
        >
          Sim
        </button>
        <button
          type="button"
          onClick={() => onChange(false)}
          aria-pressed={value === false}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
            value === false ? 'bg-ink-700 text-white' : 'border border-ink-300 text-ink-600 hover:bg-canvas'
          }`}
        >
          Não
        </button>
      </div>
    </div>
  )
}

export function OnboardingModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const updateUser = useAuth((state) => state.updateUser)
  const [step, setStep] = useState<Step>('diagnosis')
  const [diagnosis, setDiagnosis] = useState<OnboardingDiagnosis>({
    cardDebt: null,
    savingGoal: null,
    financing: null,
  })
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: api.categories.list,
    enabled: open,
  })
  const expenseCategories = useMemo(
    () => categories.filter((category) => category.kind === 'expense'),
    [categories],
  )

  // Só reinicia o fluxo quando o modal abre — não quando o usuário é atualizado
  // após salvar (senão o passo "done" seria sobrescrito pelo diagnóstico).
  useEffect(() => {
    if (!open) return
    setStep('diagnosis')
    setError('')
    const current = useAuth.getState().user
    setDiagnosis({
      cardDebt: current?.diagnosis?.cardDebt ?? null,
      savingGoal: current?.diagnosis?.savingGoal ?? null,
      financing: current?.diagnosis?.financing ?? null,
    })
  }, [open])

  useEffect(() => {
    if (!open) return
    if (!expenseCategories.some((category) => category.id === categoryId)) {
      setCategoryId(expenseCategories[0]?.id ?? '')
    }
  }, [open, expenseCategories, categoryId])

  const persist = useMutation({
    mutationFn: (input: { completed?: boolean; diagnosis?: Partial<OnboardingDiagnosis> }) =>
      api.users.updateOnboarding(input),
    onSuccess: (updated) => updateUser(updated),
  })

  async function saveProgress(completed: boolean) {
    try {
      const updated = await persist.mutateAsync({ completed, diagnosis })
      return updated
    } catch {
      return null
    }
  }

  async function skip() {
    await saveProgress(true)
    onClose()
  }

  async function goToImport() {
    await saveProgress(true)
    onClose()
    navigate('/lancamentos?importar=1')
  }

  async function saveFirstExpense() {
    setError('')
    const parsed = parseAmount(amount)
    if (!title.trim()) {
      setError('Informe uma descrição, como “Mercado” ou “Padaria”.')
      return
    }
    if (!Number.isFinite(parsed) || Math.abs(parsed) <= 0) {
      setError('Informe um valor maior que zero.')
      return
    }
    if (!categoryId) {
      setError('Escolha uma categoria.')
      return
    }
    setSaving(true)
    try {
      await api.transactions.create({
        type: 'expense',
        amount: Math.abs(parsed),
        title: title.trim(),
        categoryId,
        date: todayISO(),
        kind: 'variable',
        status: 'paid',
        description: 'Primeiro lançamento pelo onboarding',
      })
      await saveProgress(true)
      void queryClient.invalidateQueries({ queryKey: ['transactions'] })
      void queryClient.invalidateQueries({ queryKey: ['transactions-range'] })
      void queryClient.invalidateQueries({ queryKey: ['budgets'] })
      void queryClient.invalidateQueries({ queryKey: ['users', 'streak'] })
      toast.success('Primeiro lançamento registrado!')
      setStep('done')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar agora.')
    } finally {
      setSaving(false)
    }
  }

  const answersCount = [diagnosis.cardDebt, diagnosis.savingGoal, diagnosis.financing].filter(
    (value) => value !== null,
  ).length

  return (
    <Modal
      open={open}
      onClose={() => void skip()}
      title={step === 'done' ? 'Tudo pronto!' : 'Vamos começar'}
      description={
        step === 'diagnosis'
          ? 'Passo 1 de 3 · Diagnóstico opcional em 3 perguntas'
          : step === 'choose' || step === 'launch' || step === 'import'
            ? 'Passo 2 de 3 · Escolha por onde começar'
            : 'Passo 3 de 3 · Seu painel já está preenchido'
      }
      width="max-w-xl"
      footer={
        step === 'diagnosis' ? (
          <>
            <Button variant="secondary" onClick={() => void skip()} disabled={persist.isPending}>
              Pular por agora
            </Button>
            <Button onClick={() => setStep('choose')}>
              Continuar <ArrowRight size={15} />
            </Button>
          </>
        ) : step === 'choose' ? (
          <>
            <Button variant="secondary" onClick={() => setStep('diagnosis')}>
              Voltar
            </Button>
            <Button variant="ghost" onClick={() => void skip()}>
              Só ver o painel
            </Button>
          </>
        ) : step === 'launch' ? (
          <>
            <Button variant="secondary" onClick={() => setStep('choose')} disabled={saving}>
              Voltar
            </Button>
            <Button onClick={() => void saveFirstExpense()} disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar e ver meu painel'}
            </Button>
          </>
        ) : step === 'import' ? (
          <>
            <Button variant="secondary" onClick={() => setStep('choose')}>
              Voltar
            </Button>
            <Button onClick={() => void goToImport()}>
              <FileSpreadsheet size={15} /> Abrir importação
            </Button>
          </>
        ) : (
          <Button onClick={onClose}>Ver meu painel</Button>
        )
      }
    >
      {step === 'diagnosis' ? (
        <div className="space-y-3">
          <p className="text-sm text-ink-600">
            Responda se quiser (é opcional): usamos suas respostas para sugerir o primeiro passo certo no painel.
          </p>
          <BoolChoice
            label="Você tem dívida no cartão ou quer organizar melhor seus gastos?"
            value={diagnosis.cardDebt}
            onChange={(value) => setDiagnosis((current) => ({ ...current, cardDebt: value }))}
          />
          <BoolChoice
            label="Quer juntar dinheiro para algo (viagem, curso, reserva)?"
            value={diagnosis.savingGoal}
            onChange={(value) => setDiagnosis((current) => ({ ...current, savingGoal: value }))}
          />
          <BoolChoice
            label="Quer saber se cabe um financiamento ou parcelamento?"
            value={diagnosis.financing}
            onChange={(value) => setDiagnosis((current) => ({ ...current, financing: value }))}
          />
          <p className="text-[11px] text-ink-400">
            {answersCount === 0
              ? 'Nenhuma resposta ainda — você pode continuar sem responder.'
              : `${answersCount} resposta(s) registrada(s). Você pode mudar depois.`}
          </p>
        </div>
      ) : null}

      {step === 'choose' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setStep('import')}
            className="flex flex-col items-start gap-2 rounded-card border border-ink-300 bg-surface p-4 text-left transition-colors hover:border-brand-400 hover:bg-brand-50/40"
          >
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-100 text-brand-700">
              <FileSpreadsheet size={19} />
            </span>
            <span className="font-semibold text-ink-900">Importar extrato CSV</span>
            <span className="text-xs leading-relaxed text-ink-500">
              Traga dezenas de lançamentos de uma vez. O arquivo é lido no seu navegador.
            </span>
          </button>
          <button
            type="button"
            onClick={() => setStep('launch')}
            className="flex flex-col items-start gap-2 rounded-card border border-ink-300 bg-surface p-4 text-left transition-colors hover:border-brand-400 hover:bg-brand-50/40"
          >
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-accent-100 text-accent-800">
              <Plus size={19} />
            </span>
            <span className="font-semibold text-ink-900">Lançar um gasto de hoje</span>
            <span className="text-xs leading-relaxed text-ink-500">
              Em 30 segundos o painel já mostra seu primeiro número. Dá para editar depois.
            </span>
          </button>
          <div className="sm:col-span-2 rounded-lg bg-canvas px-3 py-2 text-[11px] leading-relaxed text-ink-500">
            <Sparkles size={12} className="mr-1 inline" /> Nada é obrigatório: você pode pular e explorar o painel no seu
            ritmo. Os cálculos rodam no seu navegador.
          </div>
        </div>
      ) : null}

      {step === 'import' ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50/50 p-4">
            <FileSpreadsheet size={22} className="mt-0.5 shrink-0 text-brand-600" />
            <div className="text-sm text-ink-700">
              <p className="font-semibold">Como funciona a importação</p>
              <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-ink-600">
                <li>Escolha o CSV ou Excel do seu banco (ou baixe o modelo de planilha).</li>
                <li>Confira as colunas de data, descrição e valor e veja a prévia de 5 linhas.</li>
                <li>Confirme: só os lançamentos válidos vão para a sua conta.</li>
              </ol>
              <p className="mt-2 text-xs text-brand-800">
                O arquivo é lido no seu navegador antes de qualquer envio. Nunca pedimos senha do banco.
              </p>
            </div>
          </div>
          <p className="text-xs text-ink-500">
            Ao abrir a importação, voltamos direto para Lançamentos com o seletor de arquivo já disponível.
          </p>
        </div>
      ) : null}

      {step === 'launch' ? (
        <div className="space-y-4">
          <Field label="O que você gastou hoje?" htmlFor="onboarding-title">
            <Input
              id="onboarding-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ex.: Mercado, café, transporte…"
              autoFocus
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Valor"
              htmlFor="onboarding-amount"
              hint={Number.isFinite(parseAmount(amount)) ? formatCurrency(Math.abs(parseAmount(amount))) : 'Ex.: 32,50'}
            >
              <Input
                id="onboarding-amount"
                inputMode="decimal"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="0,00"
              />
            </Field>
            <Field label="Categoria" htmlFor="onboarding-category">
              <Select
                id="onboarding-category"
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
              >
                {expenseCategories.length === 0 ? <option value="">Nenhuma categoria</option> : null}
                {expenseCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="rounded-lg bg-canvas px-3 py-2 text-[11px] text-ink-500">
            <Target size={12} className="mr-1 inline" /> O lançamento entra como pago, despesa variável e data de hoje.
            Você pode editar ou excluir quando quiser.
          </div>
          {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
        </div>
      ) : null}

      {step === 'done' ? (
        <div className="flex flex-col items-center py-4 text-center">
          <OrbitRing size={72} className="text-brand-600" label="Tudo pronto" />
          <h3 className="mt-4 text-lg font-semibold">Seu painel já está preenchido</h3>
          <p className="mt-1 max-w-sm text-sm text-ink-500">
            Agora os gráficos, o termômetro 50-30-20 e os alertas usam o seu primeiro lançamento. Que tal criar um
            orçamento ou uma meta em seguida?
          </p>
        </div>
      ) : null}
    </Modal>
  )
}
