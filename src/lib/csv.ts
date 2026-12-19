import Papa from 'papaparse'
import * as XLSX from 'xlsx'

export interface ParsedCsv {
  headers: string[]
  rows: Record<string, string>[]
}

/** Lê CSV ou planilha Excel (.xlsx/.xls) no navegador, sem enviar o arquivo. */
export async function parseSpreadsheetFile(file: File): Promise<ParsedCsv> {
  if (!/\.(xlsx|xls|ods)$/i.test(file.name)) return parseCsvFile(file)

  const buffer = await file.arrayBuffer()
  // cellDates: células formatadas como data no Excel viram Date de verdade,
  // em vez de número de série (ex.: 46023), para a importação não descartar linhas.
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true })
  const sheetName = workbook.SheetNames[0]
  const sheet = sheetName ? workbook.Sheets[sheetName] : undefined
  if (!sheet) throw new Error('A planilha não tem nenhuma aba legível.')

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', blankrows: false })
  if (matrix.length === 0) throw new Error('A planilha está vazia.')

  const cellText = (cell: unknown): string => {
    if (cell instanceof Date) {
      if (Number.isNaN(cell.getTime())) return ''
      const year = cell.getFullYear()
      const month = String(cell.getMonth() + 1).padStart(2, '0')
      const day = String(cell.getDate()).padStart(2, '0')
      return `${year}-${month}-${day}`
    }
    return String(cell ?? '').trim()
  }

  const rawHeaders = (matrix[0] ?? []).map(cellText)
  const headers = rawHeaders.filter(Boolean)
  if (headers.length === 0) throw new Error('Não foi possível identificar as colunas da planilha.')

  const rows: Record<string, string>[] = []
  for (const rawRow of matrix.slice(1)) {
    const row: Record<string, string> = {}
    let hasValue = false
    for (let index = 0; index < rawHeaders.length; index += 1) {
      const header = rawHeaders[index]
      if (!header) continue
      const value = cellText(rawRow[index])
      row[header] = value
      if (value) hasValue = true
    }
    if (hasValue) rows.push(row)
  }

  return { headers, rows }
}

export function parseCsvFile(file: File): Promise<ParsedCsv> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      delimiter: '',
      transformHeader: (header) => header.trim(),
      complete: (result) => {
        const headers = (result.meta.fields ?? []).filter(Boolean)
        const rows = result.data
          .map((row) => {
            const normalized: Record<string, string> = {}
            for (const header of headers) {
              normalized[header] = String(row[header] ?? '').trim()
            }
            return normalized
          })
          .filter((row) => Object.values(row).some((value) => value.length > 0))

        if (headers.length === 0) {
          reject(new Error('Não foi possível identificar as colunas do CSV.'))
          return
        }

        resolve({ headers, rows })
      },
      error: (error) => reject(error),
    })
  })
}

export function detectColumn(headers: string[], aliases: string[]): string {
  const normalized = headers.map((header) => ({
    original: header,
    key: header
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, ''),
  }))

  for (const alias of aliases) {
    const key = alias.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')
    const found = normalized.find((item) => item.key === key || item.key.includes(key))
    if (found) return found.original
  }

  return ''
}

export function guessColumns(headers: string[]): { date: string; title: string; amount: string } {
  return {
    date: detectColumn(headers, ['data', 'date', 'data movimento', 'data lancamento', 'dt']),
    title: detectColumn(headers, ['descricao', 'historico', 'lancamento', 'title', 'estabelecimento', 'memo']),
    amount: detectColumn(headers, ['valor', 'amount', 'montante', 'value']),
  }
}

/** Converte "R$ 1.234,56", "1,234.56", "-12,00", "(12,00)" em número. */
export function parseAmount(raw: string): number {
  if (!raw) return NaN
  const negative = raw.includes('(') || raw.trim().startsWith('-') || raw.trim().endsWith('-')
  let cleaned = raw.replace(/[^\d.,-]/g, '')
  cleaned = cleaned.replace(/-/g, '')

  const lastComma = cleaned.lastIndexOf(',')
  const lastDot = cleaned.lastIndexOf('.')

  if (lastComma > -1 && lastDot > -1) {
    cleaned = lastComma > lastDot
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.replace(/,/g, '')
  } else if (lastComma > -1) {
    cleaned = cleaned.replace(',', '.')
  }

  const value = Number(cleaned)
  if (!Number.isFinite(value)) return NaN
  return negative ? -Math.abs(value) : value
}

/** Aceita dd/mm/aaaa, aaaa-mm-dd e dd/mm/aa. Retorna ISO (aaaa-mm-dd). */
export function parseCsvDate(raw: string): string | null {
  const value = raw.trim()
  if (!value) return null

  const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`

  const brMatch = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/)
  if (brMatch) {
    const day = brMatch[1]?.padStart(2, '0')
    const month = brMatch[2]?.padStart(2, '0')
    let year = brMatch[3] ?? ''
    if (year.length === 2) year = `20${year}`
    return `${year}-${month}-${day}`
  }

  const parsed = new Date(value)
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10)
  return null
}
