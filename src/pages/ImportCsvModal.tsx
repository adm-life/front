import { useMemo, useRef, useState } from 'react'
import { FileSpreadsheet, Lock, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { guessColumns, parseAmount, parseCsvDate, parseSpreadsheetFile, type ParsedCsv } from '@/lib/csv'
import { formatCurrency } from '@/lib/format'
import type { Category, TransactionInput, TransactionType } from '@/types'
import { Button, Field, Modal, Select } from '@/components/ui'

export function ImportCsvModal({
  open,
  onClose,
  categories,
  onDone,
}: {
  open: boolean
  onClose: () => void
  categories: Category[]
  onDone: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [parsed, setParsed] = useState<ParsedCsv | null>(null)
  const [fileName, setFileName] = useState('')
  const [dateColumn, setDateColumn] = useState('')
  const [titleColumn, setTitleColumn] = useState('')
  const [amountColumn, setAmountColumn] = useState('')
  const [type, setType] = useState<TransactionType>('expense')
  const [categoryId, setCategoryId] = useState('')
  const [error, setError] = useState('')
  const [importing, setImporting] = useState(false)

  const availableCategories = useMemo(
    () => categories.filter((category) => category.kind === type),
    [categories, type],
  )

  function reset() {
    setParsed(null)
    setFileName('')
    setDateColumn('')
    setTitleColumn('')
    setAmountColumn('')
    setError('')
  }

  async function handleFile(file: File | undefined) {
    if (!file) return
    setError('')
    try {
      const result = await parseSpreadsheetFile(file)
      const guessed = guessColumns(result.headers)
      setParsed(result)
      setFileName(file.name)
      setDateColumn(guessed.date)
      setTitleColumn(guessed.title)
      setAmountColumn(guessed.amount)
      setType('expense')
      setCategoryId(categories.find((category) => category.kind === 'expense')?.id ?? '')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível ler o CSV.')
    }
  }

  const items = useMemo<TransactionInput[]>(() => {
    if (!parsed || !dateColumn || !titleColumn || !amountColumn || !categoryId) return []
    const result: TransactionInput[] = []

    for (const row of parsed.rows) {
      const date = parseCsvDate(row[dateColumn] ?? '')
      const amount = Math.abs(parseAmount(row[amountColumn] ?? ''))
      const title = (row[titleColumn] ?? '').trim()
      if (!date || !Number.isFinite(amount) || amount <= 0 || title.length < 2) continue
      result.push({
        type,
        amount,
        title,
        categoryId,
        date,
        kind: 'variable',
        status: 'paid',
        description: 'Importado do extrato',
      })
    }

    return result
  }, [parsed, dateColumn, titleColumn, amountColumn, categoryId, type])

  async function handleImport() {
    if (items.length === 0) {
      setError('Nenhuma linha válida encontrada com esse mapeamento.')
      return
    }

    setImporting(true)
    try {
      const result = await api.transactions.importBatch(items)
      toast.success(`${result.created} lançamento(s) importado(s).`)
      onDone()
      onClose()
      reset()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao importar.')
    } finally {
      setImporting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Importar extrato CSV ou planilha"
      description="O arquivo é lido no seu navegador antes de qualquer envio. Nada sai do seu computador até você confirmar."
      width="max-w-3xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={importing}>
            Cancelar
          </Button>
          <Button onClick={handleImport} disabled={!parsed || importing || items.length === 0}>
            {importing ? 'Importando…' : `Importar ${items.length} lançamento(s)`}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <ol className="grid grid-cols-3 gap-2 text-[11px] font-medium text-ink-500">
          <li className={`rounded-lg px-2 py-1.5 ${!parsed ? 'bg-brand-50 text-brand-800' : 'bg-canvas'}`}>1. Escolha o arquivo</li>
          <li className={`rounded-lg px-2 py-1.5 ${parsed ? 'bg-brand-50 text-brand-800' : 'bg-canvas'}`}>2. Confira as colunas</li>
          <li className="rounded-lg bg-canvas px-2 py-1.5">3. Confirme a importação</li>
        </ol>

        {!parsed ? (
          <div
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-ink-300 bg-canvas/60 px-6 py-10 text-center hover:border-brand-400"
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              void handleFile(event.dataTransfer.files[0])
            }}
          >
            <FileSpreadsheet size={28} className="text-brand-600" />
            <p className="mt-2 text-sm font-medium">Clique ou arraste o CSV ou Excel do seu banco</p>
            <p className="mt-1 text-xs text-ink-500">Aceita .csv (vírgula, ponto e vírgula ou tabulação) e .xlsx/.xls.</p>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between rounded-lg border border-ink-300/70 bg-canvas/60 px-3 py-2">
              <p className="truncate text-sm">
                <span className="font-medium">{fileName}</span>{' '}
                <span className="text-ink-500">· {parsed.rows.length} linha(s)</span>
              </p>
              <Button variant="ghost" size="sm" onClick={reset}>
                Trocar arquivo
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Coluna de data">
                <Select value={dateColumn} onChange={(event) => setDateColumn(event.target.value)}>
                  <option value="">Selecione…</option>
                  {parsed.headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Coluna de descrição">
                <Select value={titleColumn} onChange={(event) => setTitleColumn(event.target.value)}>
                  <option value="">Selecione…</option>
                  {parsed.headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Coluna de valor">
                <Select value={amountColumn} onChange={(event) => setAmountColumn(event.target.value)}>
                  <option value="">Selecione…</option>
                  {parsed.headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Tipo dos lançamentos">
                <Select
                  value={type}
                  onChange={(event) => {
                    const next = event.target.value as TransactionType
                    setType(next)
                    setCategoryId(categories.find((category) => category.kind === next)?.id ?? '')
                  }}
                >
                  <option value="expense">Despesas</option>
                  <option value="income">Receitas</option>
                </Select>
              </Field>
              <Field label="Categoria">
                <Select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                  {availableCategories.length === 0 ? <option value="">Nenhuma categoria</option> : null}
                  {availableCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink-800">Prévia das 5 primeiras linhas</p>
                <p className="text-[11px] text-ink-500">
                  {items.length} de {parsed.rows.length} linhas válidas
                </p>
              </div>
              <div className="scrollbar-thin overflow-auto rounded-lg border border-ink-300/70">
                <table className="w-full text-left text-xs">
                  <thead className="bg-canvas text-ink-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">Data</th>
                      <th className="px-3 py-2 font-medium">Descrição</th>
                      <th className="px-3 py-2 text-right font-medium">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-300/40">
                    {items.slice(0, 5).map((item, index) => (
                      <tr key={`${item.date}-${item.title}-${index}`}>
                        <td className="whitespace-nowrap px-3 py-1.5">{item.date.split('-').reverse().join('/')}</td>
                        <td className="max-w-[320px] truncate px-3 py-1.5">{item.title}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{formatCurrency(item.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-1 text-[11px] text-ink-500">
                Conferiu? Ao confirmar, só os lançamentos válidos vão para a sua conta. Linhas sem data, valor ou descrição
                são ignoradas.
              </p>
            </div>
          </>
        )}

        {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

        <div className="rounded-lg border border-brand-200 bg-brand-50/50 px-3 py-2 text-[11px] leading-relaxed text-brand-800">
          <p className="flex items-center gap-1.5 font-medium">
            <Lock size={12} /> O arquivo é lido no seu navegador antes de qualquer envio.
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-brand-800/80">
            <Upload size={12} /> Nunca pedimos senha do banco nem acesso à sua conta. O arquivo não fica armazenado no servidor.
          </p>
        </div>
      </div>
    </Modal>
  )
}
