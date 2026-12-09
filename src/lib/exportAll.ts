import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { canExportData, EXPORT_UPGRADE_HINT } from '@/lib/catalog'
import type { ExportBundle } from '@/types'

/** Verificação obrigatória antes de gerar qualquer arquivo. */
export function assertCanExport(
  plan: string | null | undefined,
  allowed?: boolean,
): void {
  if (allowed === true) return
  if (allowed === false) throw new Error(EXPORT_UPGRADE_HINT)
  if (!canExportData(plan)) throw new Error(EXPORT_UPGRADE_HINT)
}

function pdfDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('pt-BR')
}

function pdfDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('pt-BR')
}

function money(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    Number.isFinite(value) ? value : 0,
  )
}

function lastY(doc: jsPDF, fallback: number): number {
  return (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? fallback
}

function ensureSpace(doc: jsPDF, cursorY: number, needed = 90): number {
  const pageHeight = doc.internal.pageSize.getHeight()
  if (cursorY + needed <= pageHeight - 40) return cursorY
  doc.addPage()
  return 48
}

function addSection(
  doc: jsPDF,
  cursorY: number,
  title: string,
  head: string[],
  body: Array<Array<string | number>>,
  emptyText = 'Nenhum registro.',
): number {
  let y = ensureSpace(doc, cursorY, 110)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor('#0f172a')
  doc.text(title, 40, y)
  y += 14

  if (body.length === 0) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor('#64748b')
    doc.text(emptyText, 40, y + 4)
    return y + 26
  }

  autoTable(doc, {
    startY: y,
    head: [head],
    body,
    theme: 'striped',
    headStyles: { fillColor: [14, 124, 102], fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 4 },
    margin: { left: 40, right: 40 },
  })

  return lastY(doc, y) + 26
}

/**
 * PDF completo. A checagem de plano é feita AQUI — não só no botão.
 */
export function exportBundleToPdf(
  bundle: ExportBundle,
  plan: string | null | undefined,
  allowed?: boolean,
): void {
  assertCanExport(plan, allowed)

  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.setTextColor('#0e7c66')
  doc.text('Kalisto', 40, 56)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(12)
  doc.setTextColor('#475569')
  doc.text('Exportação completa dos seus dados', 40, 76)
  doc.setFontSize(9.5)
  doc.text(`Conta: ${bundle.user.name} · ${bundle.user.email}`, 40, 94)
  doc.text(`Plano: ${bundle.user.plan}`, 40, 108)
  doc.text(`Gerado em ${pdfDateTime(bundle.generatedAt)}`, 40, 122)

  const totalTasks = bundle.projects.reduce((total, project) => total + project.tasks.length, 0)
  let cursorY = 150

  cursorY = addSection(
    doc,
    cursorY,
    'Resumo',
    ['Item', 'Quantidade'],
    [
      ['Lançamentos', bundle.transactions.length],
      ['Categorias', bundle.categories.length],
      ['Orçamentos', bundle.budgets.length],
      ['Metas', bundle.goals.length],
      ['Projetos', bundle.projects.length],
      ['Tarefas', totalTasks],
      ['Compras', bundle.orders.length],
    ],
  )

  cursorY = addSection(
    doc,
    cursorY,
    'Lançamentos',
    ['Data', 'Descrição', 'Categoria', 'Tipo', 'Status', 'Valor'],
    bundle.transactions.map((item) => [
      pdfDate(item.date),
      item.title,
      item.categoryName,
      item.type === 'income' ? 'Receita' : 'Despesa',
      item.status === 'paid' ? 'Pago' : 'Pendente',
      money(item.amount),
    ]),
  )

  cursorY = addSection(
    doc,
    cursorY,
    'Orçamentos',
    ['Categoria', 'Mês', 'Teto'],
    bundle.budgets.map((item) => [
      item.categoryName,
      item.month ?? 'Recorrente',
      money(item.limitAmount),
    ]),
  )

  cursorY = addSection(
    doc,
    cursorY,
    'Metas',
    ['Meta', 'Alvo', 'Guardado', 'Progresso', 'Prazo', 'Situação'],
    bundle.goals.map((item) => [
      item.title,
      money(item.targetAmount),
      money(item.savedAmount),
      item.targetAmount > 0 ? `${((item.savedAmount / item.targetAmount) * 100).toFixed(1)}%` : '0%',
      pdfDate(item.deadline),
      item.status,
    ]),
  )

  cursorY = addSection(
    doc,
    cursorY,
    'Projetos e tarefas',
    ['Projeto', 'Tarefa', 'Situação', 'Prazo'],
    bundle.projects.flatMap((project) =>
      project.tasks.length === 0
        ? [[project.title, '—', '—', '—']]
        : project.tasks.map((task) => [project.title, task.title, task.status, pdfDate(task.dueDate)]),
    ),
  )

  cursorY = addSection(
    doc,
    cursorY,
    'Categorias',
    ['Categoria', 'Tipo', 'Grupo', 'Cor'],
    bundle.categories.map((item) => [
      item.name,
      item.kind === 'income' ? 'Receita' : 'Despesa',
      item.bucket,
      item.color,
    ]),
  )

  cursorY = addSection(
    doc,
    cursorY,
    'Compras',
    ['Serviço', 'Tipo', 'Valor', 'Status', 'Data'],
    bundle.orders.map((item) => [
      item.productTitle,
      item.productType,
      money(item.amount),
      item.status,
      pdfDate(item.createdAt),
    ]),
  )

  if (bundle.subscription) {
    cursorY = addSection(
      doc,
      cursorY,
      'Assinatura',
      ['Provedor', 'Plano', 'Status', 'Início', 'Fim', 'Renova'],
      [
        [
          bundle.subscription.provider,
          bundle.subscription.planType,
          bundle.subscription.status,
          pdfDate(bundle.subscription.currentPeriodStart),
          pdfDate(bundle.subscription.currentPeriodEnd),
          bundle.subscription.cancelAtPeriodEnd ? 'Não' : 'Sim',
        ],
      ],
    )
  }

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor('#94a3b8')
    doc.text(
      `Kalisto · seus dados · página ${page} de ${pages}`,
      pageWidth - 40,
      doc.internal.pageSize.getHeight() - 20,
      { align: 'right' },
    )
  }

  const stamp = new Date().toISOString().slice(0, 10)
  doc.save(`kalisto-dados-${stamp}.pdf`)
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  if (/[";\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function csvNumber(value: number): string {
  if (!Number.isFinite(value)) return '0'
  return value.toFixed(2).replace('.', ',')
}

function csvDate(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

/**
 * CSV completo em uma planilha única, com a coluna `secao` para separar os
 * tipos de registro. Usa `;` e vírgula decimal (padrão do Excel em pt-BR).
 */
export function buildExportCsv(bundle: ExportBundle): string {
  const header = [
    'secao',
    'id',
    'data',
    'descricao',
    'categoria',
    'tipo',
    'status',
    'valor',
    'valor_2',
    'fornecedor',
    'observacoes',
  ]

  const rows: Array<Array<string | number>> = []

  rows.push([
    'conta',
    bundle.user.id,
    csvDate(bundle.user.createdAt),
    bundle.user.name,
    '',
    bundle.user.type ?? bundle.user.role,
    bundle.user.plan,
    '',
    '',
    '',
    bundle.user.email,
  ])

  for (const item of bundle.categories) {
    rows.push([
      'categorias',
      item.id,
      '',
      item.name,
      '',
      item.kind,
      item.bucket,
      '',
      '',
      '',
      item.color,
    ])
  }

  for (const item of bundle.transactions) {
    rows.push([
      'lancamentos',
      item.id,
      csvDate(item.date),
      item.title,
      item.categoryName,
      item.type,
      item.status,
      csvNumber(item.amount),
      '',
      '',
      [item.description, item.notes].filter(Boolean).join(' · '),
    ])
  }

  for (const item of bundle.budgets) {
    rows.push([
      'orcamentos',
      item.id,
      item.month ?? '',
      item.categoryName,
      item.categoryName,
      'limite',
      '',
      csvNumber(item.limitAmount),
      '',
      '',
      item.month ? 'Teto do mês' : 'Teto recorrente',
    ])
  }

  for (const item of bundle.goals) {
    rows.push([
      'metas',
      item.id,
      csvDate(item.deadline),
      item.title,
      '',
      'meta',
      item.status,
      csvNumber(item.targetAmount),
      csvNumber(item.savedAmount),
      '',
      item.description ?? '',
    ])
  }

  for (const project of bundle.projects) {
    rows.push([
      'projetos',
      project.id,
      '',
      project.title,
      '',
      'projeto',
      '',
      '',
      '',
      '',
      project.description ?? '',
    ])

    for (const task of project.tasks) {
      rows.push([
        'tarefas',
        task.id,
        csvDate(task.dueDate),
        task.title,
        project.title,
        'tarefa',
        task.status,
        '',
        '',
        '',
        '',
      ])
    }
  }

  for (const item of bundle.orders) {
    rows.push([
      'compras',
      item.id,
      csvDate(item.createdAt),
      item.productTitle,
      '',
      item.productType,
      item.status,
      csvNumber(item.amount),
      '',
      '',
      item.notes ?? '',
    ])
  }

  if (bundle.subscription) {
    rows.push([
      'assinatura',
      '',
      csvDate(bundle.subscription.currentPeriodEnd),
      bundle.subscription.planType,
      '',
      'assinatura',
      bundle.subscription.status,
      '',
      '',
      bundle.subscription.provider,
      bundle.subscription.cancelAtPeriodEnd ? 'Não renova' : 'Renovação automática',
    ])
  }

  const lines = [header, ...rows].map((row) => row.map(csvCell).join(';'))
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

/**
 * CSV completo. A checagem de plano é feita AQUI — não só no botão.
 */
export function exportBundleToCsv(
  bundle: ExportBundle,
  plan: string | null | undefined,
  allowed?: boolean,
): void {
  assertCanExport(plan, allowed)
  const csv = buildExportCsv(bundle)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const stamp = new Date().toISOString().slice(0, 10)
  link.href = url
  link.download = `kalisto-dados-${stamp}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
