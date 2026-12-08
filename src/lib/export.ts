import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'
import type { BudgetProgress, CategorySlice, MonthSummary } from '@/lib/finance'
import { canExportData, EXPORT_UPGRADE_HINT } from '@/lib/catalog'
import { formatCurrencyRaw, formatDate, monthLabel } from '@/lib/format'
import type { Transaction } from '@/types'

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
