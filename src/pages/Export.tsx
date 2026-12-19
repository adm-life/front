import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { api, ApiError } from '@/lib/api'
import { EXPORT_UPGRADE_HINT, canExportData, planLabel } from '@/lib/catalog'
import { exportBundleToCsv, exportBundleToPdf } from '@/lib/exportAll'
import { exportImportTemplateXlsx, exportPanelWorkbookXlsx } from '@/lib/export'
import { formatDate } from '@/lib/format'
import { useAuth } from '@/stores/auth'
import { Badge, Button, Card, PageHeader, Skeleton } from '@/components/ui'

const INCLUDED = [
  'Conta e plano',
  'Lançamentos e categorias',
  'Orçamentos',
  'Metas',
  'Projetos e tarefas',
  'Compras da loja',
  'Assinatura, quando houver',
]

export function Export() {
  const user = useAuth((state) => state.user)
  const [busy, setBusy] = useState<'pdf' | 'csv' | 'template' | 'panel' | null>(null)

  const { data: capabilities, isLoading } = useQuery({
    queryKey: ['export', 'capabilities'],
    queryFn: api.exports.capabilities,
  })

  const plan = capabilities?.plan ?? user?.plan
  const canExport = capabilities?.canExport ?? canExportData(user?.plan)
  const subscriptionEnd = capabilities?.currentPeriodEnd

  async function generate(format: 'pdf' | 'csv' | 'template' | 'panel') {
    if (!canExport) {
      toast.error(EXPORT_UPGRADE_HINT)
      return
    }

    setBusy(format)
    try {
      if (format === 'template') {
        exportImportTemplateXlsx(plan, capabilities?.canExport)
        toast.success('Modelo de importação em Excel gerado.')
        return
      }
      const bundle = await api.exports.all()
      if (format === 'pdf') exportBundleToPdf(bundle, plan, capabilities?.canExport)
      else if (format === 'csv') exportBundleToCsv(bundle, plan, capabilities?.canExport)
      else exportPanelWorkbookXlsx(bundle, plan, capabilities?.canExport)
      toast.success(`Arquivo ${format === 'panel' ? 'Excel com painel' : format.toUpperCase()} gerado com sucesso.`)
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'Não foi possível gerar o arquivo agora.'
      toast.error(message)
    } finally {
      setBusy(null)
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-5">
        <PageHeader title="Exportar dados" description="Carregando seu acesso…" />
        <Skeleton className="h-36" />
        <Skeleton className="h-52" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Exportar dados"
        description="Baixe uma cópia completa da sua conta. O arquivo é gerado no seu navegador; a API só entrega os dados brutos."
        actions={
          <Badge tone={canExport ? 'success' : 'neutral'}>
            {canExport ? <CheckCircle2 size={12} /> : <Lock size={11} />}
            {planLabel(plan)}
          </Badge>
        }
      />

      <Card
        className={
          canExport
            ? 'flex flex-wrap items-center gap-3 border-brand-200 bg-brand-50/40 p-4'
            : 'flex flex-wrap items-center gap-3 border-amber-200 bg-amber-50/50 p-4'
        }
      >
        <span
          className={
            canExport
              ? 'grid h-10 w-10 place-items-center rounded-lg bg-brand-100 text-brand-700'
              : 'grid h-10 w-10 place-items-center rounded-lg bg-amber-100 text-amber-700'
          }
        >
          {canExport ? <ShieldCheck size={18} /> : <Lock size={18} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink-900">
            {canExport ? 'Exportação liberada no seu plano' : 'Exportação disponível no Basic e Pro'}
          </p>
          <p className="mt-0.5 text-xs text-ink-600">
            {canExport
              ? 'Você pode baixar todos os seus dados em PDF ou CSV, quantas vezes quiser.'
              : 'No Free você continua com o app completo; para baixar seus dados, faça upgrade para o Basic.'}
            {subscriptionEnd ? ` Assinatura válida até ${formatDate(subscriptionEnd)}.` : ''}
          </p>
        </div>
        {canExport ? null : (
          <Link to="/planos">
            <Button size="sm">
              Ver planos <ArrowRight size={14} />
            </Button>
          </Link>
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col p-5">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-100 text-brand-700">
              <FileText size={18} />
            </span>
            <div>
              <h2 className="text-base font-semibold">PDF completo</h2>
              <p className="text-xs text-ink-500">Para arquivar, imprimir ou enviar ao contador.</p>
            </div>
          </div>
          <ul className="mt-4 flex-1 space-y-1.5 text-xs text-ink-600">
            <li>Relatório organizado por seção</li>
            <li>Lançamentos, orçamentos, metas, projetos e compras</li>
            <li>Resumo com a quantidade de registros</li>
          </ul>
          <Button
            className="mt-4 w-full justify-center"
            disabled={!canExport || busy !== null}
            title={canExport ? undefined : EXPORT_UPGRADE_HINT}
            onClick={() => void generate('pdf')}
          >
            <Download size={15} />
            {busy === 'pdf' ? 'Gerando PDF…' : 'Baixar PDF completo'}
          </Button>
        </Card>

        <Card className="flex flex-col p-5">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
              <FileSpreadsheet size={18} />
            </span>
            <div>
              <h2 className="text-base font-semibold">CSV completo</h2>
              <p className="text-xs text-ink-500">Abre no Excel ou Google Sheets.</p>
            </div>
          </div>
          <ul className="mt-4 flex-1 space-y-1.5 text-xs text-ink-600">
            <li>Uma planilha com todas as seções</li>
            <li>Coluna <strong className="text-ink-800">secao</strong> para filtrar cada tipo</li>
            <li>Valores em número e datas em AAAA-MM-DD</li>
          </ul>
          <Button
            className="mt-4 w-full justify-center"
            variant="secondary"
            disabled={!canExport || busy !== null}
            title={canExport ? undefined : EXPORT_UPGRADE_HINT}
            onClick={() => void generate('csv')}
          >
            <Download size={15} />
            {busy === 'csv' ? 'Gerando CSV…' : 'Baixar CSV completo'}
          </Button>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col p-5">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-blue-100 text-blue-700">
              <FileSpreadsheet size={18} />
            </span>
            <div>
              <h2 className="text-base font-semibold">Modelo de planilha para importar</h2>
              <p className="text-xs text-ink-500">Para quem vive no Excel ou Google Sheets.</p>
            </div>
          </div>
          <ul className="mt-4 flex-1 space-y-1.5 text-xs text-ink-600">
            <li>Planilha com as colunas aceitas em Lançamentos → Importar CSV</li>
            <li>Aba de instruções em linguagem simples</li>
            <li>O arquivo é lido no seu navegador ao importar</li>
          </ul>
          <Button
            className="mt-4 w-full justify-center"
            variant="secondary"
            disabled={!canExport || busy !== null}
            title={canExport ? undefined : EXPORT_UPGRADE_HINT}
            onClick={() => void generate('template')}
          >
            <Download size={15} />
            {busy === 'template' ? 'Gerando…' : 'Baixar modelo de importação (.xlsx)'}
          </Button>
        </Card>

        <Card className="flex flex-col p-5">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-100 text-brand-700">
              <FileSpreadsheet size={18} />
            </span>
            <div>
              <h2 className="text-base font-semibold">Planilha com painel e fórmulas</h2>
              <p className="text-xs text-ink-500">Espelha o painel e recalcula ao editar os lançamentos.</p>
            </div>
          </div>
          <ul className="mt-4 flex-1 space-y-1.5 text-xs text-ink-600">
            <li>Aba <strong className="text-ink-800">Painel</strong> com SUMIFS de receitas, despesas, saldo e categorias</li>
            <li>Abas de lançamentos, categorias e metas</li>
            <li>Fórmulas prontas para continuar no Excel ou Sheets</li>
          </ul>
          <Button
            className="mt-4 w-full justify-center"
            variant="secondary"
            disabled={!canExport || busy !== null}
            title={canExport ? undefined : EXPORT_UPGRADE_HINT}
            onClick={() => void generate('panel')}
          >
            <Download size={15} />
            {busy === 'panel' ? 'Gerando…' : 'Baixar planilha com fórmulas (.xlsx)'}
          </Button>
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-brand-600" />
          <h2 className="text-sm font-semibold">O que entra no arquivo</h2>
        </div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {INCLUDED.map((item) => (
            <li key={item} className="flex items-center gap-2 text-xs text-ink-600">
              <CheckCircle2 size={13} className="shrink-0 text-brand-600" />
              {item}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[11px] leading-relaxed text-ink-500">
          A exportação é uma cópia dos dados que já estão na sua conta. O Kalisto não envia esses
          arquivos por e-mail nem compartilha com terceiros. Se você estiver no Free, os botões ficam
          desabilitados e a API também recusa a geração.
        </p>
      </Card>
    </div>
  )
}
