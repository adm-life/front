import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import type { BudgetProgress, BucketSummary, CategorySlice, MonthSummary } from '@/lib/finance'
import { canExportData, EXPORT_UPGRADE_HINT } from '@/lib/catalog'
import { formatCurrencyRaw, formatDate, monthLabel } from '@/lib/format'
import type { ExportBundle, Goal, Transaction } from '@/types'

function assertExportAllowed(
  plan: string | null | undefined,
  allowed?: boolean,
): void {
  if (allowed === true) return
  if (allowed === false) throw new Error(EXPORT_UPGRADE_HINT)
  if (!canExportData(plan)) throw new Error(EXPORT_UPGRADE_HINT)
}

function transactionRows(transactions: Transaction[]) {
  return transactions.map((transaction) => [
    formatDate(transaction.date),
    transaction.title,
    transaction.categoryName,
    transaction.type === 'income' ? 'Receita' : 'Despesa',
    transaction.kind === 'fixed' ? 'Fixo' : 'Variável',
    transaction.status === 'paid' ? 'Pago' : 'Pendente',
    formatCurrencyRaw(transaction.amount),
  ])
}

export function exportTransactionsToXlsx(
  transactions: Transaction[],
  month: string,
  plan: string | null | undefined,
  allowed?: boolean,
): void {
  assertExportAllowed(plan, allowed)
  const rows = transactions.map((transaction) => ({
    Data: formatDate(transaction.date),
    Descrição: transaction.title,
    Categoria: transaction.categoryName,
    Tipo: transaction.type === 'income' ? 'Receita' : 'Despesa',
    Natureza: transaction.kind === 'fixed' ? 'Fixo' : 'Variável',
    Status: transaction.status === 'paid' ? 'Pago' : 'Pendente',
    Valor: transaction.amount,
    Observações: transaction.notes ?? '',
  }))

  const worksheet = XLSX.utils.json_to_sheet(rows)
  worksheet['!cols'] = [
    { wch: 12 },
    { wch: 34 },
    { wch: 20 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 14 },
    { wch: 30 },
  ]

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Lançamentos')

  const income = transactions
    .filter((item) => item.type === 'income' && item.status === 'paid')
    .reduce((total, item) => total + item.amount, 0)
  const expense = transactions
    .filter((item) => item.type === 'expense' && item.status === 'paid')
    .reduce((total, item) => total + item.amount, 0)

  const summary = XLSX.utils.json_to_sheet([
    { Indicador: 'Mês', Valor: monthLabel(month) },
    { Indicador: 'Receitas pagas', Valor: income },
    { Indicador: 'Despesas pagas', Valor: expense },
    { Indicador: 'Saldo', Valor: income - expense },
  ])
  summary['!cols'] = [{ wch: 22 }, { wch: 20 }]
  XLSX.utils.book_append_sheet(workbook, summary, 'Resumo')

  XLSX.writeFile(workbook, `kalisto-${month}.xlsx`)
}

export interface PdfReportInput {
  month: string
  summary: MonthSummary
  transactions: Transaction[]
  byCategory: CategorySlice[]
  budgets: BudgetProgress[]
}

export function exportReportPdf(
  input: PdfReportInput,
  plan: string | null | undefined,
  allowed?: boolean,
): void {
  assertExportAllowed(plan, allowed)
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  let cursorY = 56

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.setTextColor('#0e7c66')
  doc.text('Kalisto', 40, cursorY)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.setTextColor('#475569')
  doc.text(`Relatório financeiro — ${monthLabel(input.month)}`, 40, cursorY + 18)
  doc.text(`Gerado em ${new Date().toLocaleString('pt-BR')}`, 40, cursorY + 34)

  cursorY += 60

  autoTable(doc, {
    startY: cursorY,
    head: [['Resumo do mês', 'Valor']],
    body: [
      ['Receitas pagas', formatCurrencyRaw(input.summary.income)],
      ['Despesas pagas', formatCurrencyRaw(input.summary.expense)],
      ['Saldo realizado', formatCurrencyRaw(input.summary.balance)],
      ['Receitas pendentes', formatCurrencyRaw(input.summary.pendingIncome)],
      ['Despesas pendentes', formatCurrencyRaw(input.summary.pendingExpense)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [14, 124, 102] },
    styles: { fontSize: 10, cellPadding: 6 },
    columnStyles: { 1: { halign: 'right' } },
    margin: { left: 40, right: 40 },
  })

  const afterSummary = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY
  cursorY = afterSummary + 28

  if (input.byCategory.length > 0) {
    autoTable(doc, {
      startY: cursorY,
      head: [['Categoria', 'Valor', 'Participação']],
      body: input.byCategory.map((item) => [
        item.name,
        formatCurrencyRaw(item.value),
        `${item.share.toFixed(1)}%`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [14, 124, 102] },
      styles: { fontSize: 10, cellPadding: 6 },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
      margin: { left: 40, right: 40 },
    })
    const afterCategory = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY
    cursorY = afterCategory + 28
  }

  if (input.budgets.length > 0) {
    autoTable(doc, {
      startY: cursorY,
      head: [['Orçamento', 'Teto', 'Usado', 'Uso']],
      body: input.budgets.map((budget) => [
        budget.categoryName,
        formatCurrencyRaw(budget.limitAmount),
        formatCurrencyRaw(budget.spent),
        `${budget.percent.toFixed(1)}%`,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [14, 124, 102] },
      styles: { fontSize: 10, cellPadding: 6 },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
      margin: { left: 40, right: 40 },
    })
    const afterBudgets = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY
    cursorY = afterBudgets + 28
  }

  doc.addPage()
  cursorY = 50

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor('#0f172a')
  doc.text('Lançamentos', 40, cursorY)
  cursorY += 16

  autoTable(doc, {
    startY: cursorY,
    head: [['Data', 'Descrição', 'Categoria', 'Tipo', 'Status', 'Valor']],
    body: transactionRows(input.transactions),
    theme: 'striped',
    headStyles: { fillColor: [14, 124, 102] },
    styles: { fontSize: 8.5, cellPadding: 5 },
    columnStyles: { 5: { halign: 'right' } },
    margin: { left: 40, right: 40 },
    didDrawPage: (data) => {
      doc.setFontSize(8)
      doc.setTextColor('#94a3b8')
      doc.text(
        `Kalisto · página ${doc.getNumberOfPages()}`,
        pageWidth - 40,
        doc.internal.pageSize.getHeight() - 20,
        { align: 'right' },
      )
      if (data.pageNumber === 1) {
        doc.setFontSize(8)
      }
    },
  })

  doc.save(`kalisto-relatorio-${input.month}.pdf`)
}

export interface MonthlySnapshotInput {
  month: string
  summary: MonthSummary
  byCategory: CategorySlice[]
  thermometer: { buckets: BucketSummary[]; income: number; totalExpense: number }
  budgets: BudgetProgress[]
  goal: Goal | null
  hideValues: boolean
  userName?: string
}

/** "Raio-x do mês": cartão-resumo bonito para guardar ou compartilhar. */
export function exportMonthlySnapshotPdf(input: MonthlySnapshotInput): void {
  const doc = new jsPDF({ unit: 'pt', format: [600, 840] })
  const width = doc.internal.pageSize.getWidth()
  const heightHeight = doc.internal.pageSize.getHeight()
  const hidden = input.hideValues
  const money = (value: number) => (hidden ? 'R$ ••••' : formatCurrencyRaw(value))
  const percent = (value: number) => `${value.toFixed(0)}%`

  // Fundo
  doc.setFillColor('#082e26')
  doc.rect(0, 0, width, heightHeight, 'F')
  doc.setFillColor('#0e7c66')
  doc.circle(width - 20, 40, 150, 'F')
  doc.setFillColor('#0a5c4c')
  doc.circle(width - 40, 80, 90, 'F')

  // Órbita
  doc.setDrawColor('#e9c46a')
  doc.setLineWidth(2)
  doc.ellipse(width - 96, 96, 82, 38, 'S')
  doc.setFillColor('#ffffff')
  doc.circle(width - 96, 96, 21, 'F')
  doc.setFillColor('#e9c46a')
  doc.circle(width - 32, 60, 7, 'F')

  // Marca
  doc.setTextColor('#ffffff')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(26)
  doc.text('Kalisto', 44, 64)
  doc.setTextColor('#e9c46a')
  doc.text('.', 44 + doc.getTextWidth('Kalisto'), 64)
  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor('#cfe7df')
  doc.text('Finanças + qualidade de vida', 44, 82)

  // Mês
  doc.setTextColor('#ffffff')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(24)
  doc.text(`Raio-x de ${monthLabel(input.month)}`, 44, 148)
  if (input.userName) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(11)
    doc.setTextColor('#a9d6c9')
    doc.text(`${input.userName} · gerado em ${new Date().toLocaleDateString('pt-BR')}`, 44, 168)
  }

  // Três números principais
  const cards = [
    { label: 'Entrou', value: input.summary.income, tone: '#7ed9c1' },
    { label: 'Saiu', value: input.summary.expense, tone: '#fca5a5' },
    { label: 'Saldo do mês', value: input.summary.balance, tone: input.summary.balance >= 0 ? '#e9c46a' : '#fca5a5' },
  ]
  const cardWidth = (width - 44 * 2 - 16) / 3
  cards.forEach((card, index) => {
    const x = 44 + index * (cardWidth + 8)
    const y = 200
    doc.setFillColor('#103b32')
    doc.roundedRect(x, y, cardWidth, 86, 12, 12, 'F')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor('#a9d6c9')
    doc.text(card.label, x + 14, y + 24)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(card.label === 'Saldo do mês' ? 15 : 17)
    doc.setTextColor(card.tone)
    doc.text(money(card.value), x + 14, y + 56)
  })

  // Termômetro 50-30-20
  let cursorY = 324
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor('#ffffff')
  doc.text('Termômetro 50-30-20', 44, cursorY)
  cursorY += 20
  const palette: Record<string, [number, number, number]> = {
    needs: [126, 217, 193],
    wants: [233, 196, 106],
    savings: [69, 192, 163],
  }
  input.thermometer.buckets.forEach((bucket) => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor('#d7ebe5')
    doc.text(bucket.label, 44, cursorY)
    doc.setTextColor('#ffffff')
    doc.setFont('helvetica', 'bold')
    doc.text(`${percent(bucket.percentOfIncome)} (meta ${bucket.target}%) · ${money(bucket.amount)}`, width - 44, cursorY, {
      align: 'right',
    })
    const barY = cursorY + 8
    doc.setFillColor('#19493f')
    doc.roundedRect(44, barY, width - 88, 10, 5, 5, 'F')
    const tone = palette[bucket.bucket] ?? [126, 217, 193]
    const ratio = bucket.target > 0 ? Math.min(1, bucket.percentOfIncome / bucket.target) : 0
    if (ratio > 0) {
      doc.setFillColor(tone[0], tone[1], tone[2])
      doc.roundedRect(44, barY, Math.max(10, (width - 88) * ratio), 10, 5, 5, 'F')
    }
    cursorY += 40
  })

  // Orçamentos em destaque
  const alerts = input.budgets.filter((budget) => budget.level !== 'ok').slice(0, 3)
  if (alerts.length > 0) {
    doc.setFillColor('#103b32')
    doc.roundedRect(44, cursorY - 6, width - 88, 28 + alerts.length * 18, 12, 12, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor('#fcd34d')
    doc.text('Atenção no orçamento', 58, cursorY + 14)
    let lineY = cursorY + 34
    for (const budget of alerts) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      doc.setTextColor('#e5f3ef')
      const text = budget.percent >= 100
        ? `${budget.categoryName}: ${percent(budget.percent)} do teto (estourou ${money(budget.spent - budget.limitAmount)})`
        : `${budget.categoryName}: ${percent(budget.percent)} do teto (restam ${money(budget.limitAmount - budget.spent)})`
      doc.text(text, 58, lineY)
      lineY += 18
    }
    cursorY += 46 + alerts.length * 18
  }

  // Meta do mês
  cursorY = Math.max(cursorY, 520)
  doc.setFillColor('#103b32')
  doc.roundedRect(44, cursorY, width - 88, 104, 14, 14, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor('#e9c46a')
  doc.text('Meta em destaque', 60, cursorY + 26)
  if (input.goal) {
    const pct = input.goal.targetAmount > 0
      ? Math.min(100, (input.goal.savedAmount / input.goal.targetAmount) * 100)
      : 0
    doc.setTextColor('#ffffff')
    doc.setFontSize(15)
    doc.text(input.goal.title, 60, cursorY + 50)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor('#cfe7df')
    doc.text(`${money(input.goal.savedAmount)} de ${money(input.goal.targetAmount)} · ${percent(pct)}`, 60, cursorY + 70)
    doc.setFillColor('#19493f')
    doc.roundedRect(60, cursorY + 80, width - 120, 8, 4, 4, 'F')
    if (pct > 0) {
      doc.setFillColor('#e9c46a')
      doc.roundedRect(60, cursorY + 80, Math.max(8, ((width - 120) * pct) / 100), 8, 4, 4, 'F')
    }
  } else {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(11)
    doc.setTextColor('#cfe7df')
    doc.text('Crie uma meta para acompanhar seu próximo objetivo.', 60, cursorY + 54)
  }

  // Sugestão
  const suggestion = alerts.length > 0
    ? `Sugestão: ${alerts[0]?.categoryName} está em ${percent(alerts[0]?.percent ?? 0)} do teto. Ajuste o próximo gasto para fechar o mês com folga.`
    : input.summary.balance > 0
      ? `Sugestão: sobraram ${money(input.summary.balance)}. Que tal transformar parte dessa sobra em aporte na sua meta?`
      : 'Sugestão: revise as maiores categorias do mês e veja onde dá para recuar sem perder qualidade de vida.'
  if (alerts.length > 0) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor('#d7ebe5')
    doc.text(doc.splitTextToSize(suggestion, width - 88), 44, Math.min(heightHeight - 86, cursorY + 136))
  } else {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor('#d7ebe5')
    doc.text(doc.splitTextToSize(suggestion, width - 88), 44, Math.min(heightHeight - 86, cursorY + 136))
  }

  // Rodapé
  doc.setFontSize(9)
  doc.setTextColor('#8fbdb0')
  doc.text(
    hidden ? 'Valores ocultados para compartilhar. Simulação do Kalisto.' : 'Gerado no seu navegador · kalisto.com.br',
    44,
    heightHeight - 30,
  )
  doc.save(`kalisto-raio-x-${input.month}${hidden ? '-sem-valores' : ''}.pdf`)
}

const TRANSACTION_HEADERS = [
  'Data',
  'Descrição',
  'Categoria',
  'Tipo',
  'Natureza',
  'Status',
  'Valor',
  'Observações',
]

/** Modelo vazio para importar em Lançamentos → Importar CSV/Excel. */
export function exportImportTemplateXlsx(plan: string | null | undefined, allowed?: boolean): void {
  assertExportAllowed(plan, allowed)
  const sheet = XLSX.utils.aoa_to_sheet([TRANSACTION_HEADERS])
  sheet['!cols'] = [
    { wch: 12 }, { wch: 34 }, { wch: 20 }, { wch: 12 },
    { wch: 12 }, { wch: 10 }, { wch: 14 }, { wch: 30 },
  ]
  const instructions = XLSX.utils.aoa_to_sheet([
    ['Como usar o modelo Kalisto'],
    ['1. Preencha uma linha por lançamento na aba "Lançamentos".'],
    ['2. Data no formato AAAA-MM-DD ou DD/MM/AAAA.'],
    ['3. Tipo: Receita ou Despesa. Natureza: Fixo ou Variável. Status: Pago ou Pendente.'],
    ['4. Valor em número (ex.: 1250.90).'],
    ['5. Salve o arquivo e importe em Lançamentos → Importar CSV.'],
    ['6. O arquivo é lido no seu navegador antes de qualquer envio. Nunca pedimos senha do banco.'],
  ])
  instructions['!cols'] = [{ wch: 92 }]
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, 'Lançamentos')
  XLSX.utils.book_append_sheet(workbook, instructions, 'Instruções')
  XLSX.writeFile(workbook, 'kalisto-modelo-importacao.xlsx')
}

/** Espelho do painel em planilha, com fórmulas que recalculam ao editar os dados. */
export function exportPanelWorkbookXlsx(
  bundle: ExportBundle,
  plan: string | null | undefined,
  allowed?: boolean,
): void {
  assertExportAllowed(plan, allowed)
  const transactionRows: Array<Array<string | number>> = [TRANSACTION_HEADERS]
  for (const transaction of bundle.transactions) {
    transactionRows.push([
      transaction.date.slice(0, 10),
      transaction.title,
      transaction.categoryName,
      transaction.type === 'income' ? 'Receita' : 'Despesa',
      transaction.kind === 'fixed' ? 'Fixo' : 'Variável',
      transaction.status === 'paid' ? 'Pago' : 'Pendente',
      transaction.amount,
      transaction.notes ?? '',
    ])
  }

  const lastRow = Math.max(2, transactionRows.length)
  const txSheet = XLSX.utils.aoa_to_sheet(transactionRows)
  txSheet['!cols'] = [
    { wch: 12 }, { wch: 34 }, { wch: 20 }, { wch: 12 },
    { wch: 12 }, { wch: 10 }, { wch: 14 }, { wch: 30 },
  ]

  const catSheet = XLSX.utils.aoa_to_sheet([
    ['Categoria', 'Tipo', 'Grupo 50-30-20'],
    ...bundle.categories.map((category) => [
      category.name,
      category.kind === 'income' ? 'Receita' : 'Despesa',
      category.bucket === 'needs' ? 'Necessidades' : category.bucket === 'wants' ? 'Desejos' : 'Poupança',
    ]),
  ])
  catSheet['!cols'] = [{ wch: 24 }, { wch: 12 }, { wch: 20 }]

  const goalRows: Array<Array<string | number>> = [['Meta', 'Alvo', 'Guardado', 'Progresso', 'Prazo', 'Situação']]
  for (const goal of bundle.goals) {
    goalRows.push([
      goal.title,
      goal.targetAmount,
      goal.savedAmount,
      goal.targetAmount > 0 ? goal.savedAmount / goal.targetAmount : 0,
      goal.deadline ? goal.deadline.slice(0, 10) : '',
      goal.status,
    ])
  }
  const goalSheet = XLSX.utils.aoa_to_sheet(goalRows)
  goalSheet['!cols'] = [{ wch: 28 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }]
  for (let row = 2; row <= bundle.goals.length + 1; row += 1) {
    const cell = goalSheet[`D${row}`]
    if (cell) cell.z = '0%'
  }

  const panelSheet = XLSX.utils.aoa_to_sheet([
    ['Painel Kalisto (fórmulas)'],
    ['Indicador', 'Valor'],
    ['Receitas pagas', 0],
    ['Despesas pagas', 0],
    ['Saldo realizado', 0],
    ['Receitas pendentes', 0],
    ['Despesas pendentes', 0],
    ['Total de lançamentos', 0],
    [],
    ['Gastos pagos por categoria', 'Valor'],
    ...bundle.categories
      .filter((category) => category.kind === 'expense')
      .map((category) => [category.name, 0]),
  ])

  panelSheet['B3'] = { t: 'n', f: `SUMIFS(Lançamentos!$G$2:$G$${lastRow},Lançamentos!$D$2:$D$${lastRow},"Receita",Lançamentos!$F$2:$F$${lastRow},"Pago")` }
  panelSheet['B4'] = { t: 'n', f: `SUMIFS(Lançamentos!$G$2:$G$${lastRow},Lançamentos!$D$2:$D$${lastRow},"Despesa",Lançamentos!$F$2:$F$${lastRow},"Pago")` }
  panelSheet['B5'] = { t: 'n', f: 'B3-B4' }
  panelSheet['B6'] = { t: 'n', f: `SUMIFS(Lançamentos!$G$2:$G$${lastRow},Lançamentos!$D$2:$D$${lastRow},"Receita",Lançamentos!$F$2:$F$${lastRow},"Pendente")` }
  panelSheet['B7'] = { t: 'n', f: `SUMIFS(Lançamentos!$G$2:$G$${lastRow},Lançamentos!$D$2:$D$${lastRow},"Despesa",Lançamentos!$F$2:$F$${lastRow},"Pendente")` }
  panelSheet['B8'] = { t: 'n', f: `COUNTA(Lançamentos!$B$2:$B$${lastRow})` }
  let panelRow = 11
  for (const category of bundle.categories.filter((item) => item.kind === 'expense')) {
    panelSheet[`B${panelRow}`] = {
      t: 'n',
      f: `SUMIFS(Lançamentos!$G$2:$G$${lastRow},Lançamentos!$C$2:$C$${lastRow},"${category.name.replace(/"/g, '""')}",Lançamentos!$D$2:$D$${lastRow},"Despesa",Lançamentos!$F$2:$F$${lastRow},"Pago")`,
    }
    panelRow += 1
  }
  panelSheet['!cols'] = [{ wch: 34 }, { wch: 18 }]
  panelSheet['!ref'] = `A1:B${Math.max(panelRow - 1, 11)}`

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, panelSheet, 'Painel')
  XLSX.utils.book_append_sheet(workbook, txSheet, 'Lançamentos')
  XLSX.utils.book_append_sheet(workbook, catSheet, 'Categorias')
  if (bundle.goals.length > 0) XLSX.utils.book_append_sheet(workbook, goalSheet, 'Metas')
  XLSX.writeFile(workbook, 'kalisto-painel-planilha.xlsx')
}
