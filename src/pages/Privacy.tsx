import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Calculator,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { planLabel } from '@/lib/catalog'
import { useAuth } from '@/stores/auth'
import { Badge, Button, Card, Skeleton } from '@/components/ui'
import { Logo } from '@/components/Logo'
import { PrivacySeal } from '@/components/PrivacySeal'

export function Privacy() {
  const navigate = useNavigate()
  const { token, user } = useAuth()
  const [showSummary, setShowSummary] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const summaryQuery = useQuery({
    queryKey: ['users', 'privacy'],
    queryFn: api.users.privacy,
    enabled: Boolean(token) && showSummary,
  })

  async function downloadData() {
    if (!token) {
      navigate('/login')
      return
    }
    setDownloading(true)
    try {
      const bundle = await api.users.myData()
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `kalisto-meus-dados-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      toast.success('Cópia dos seus dados baixada em JSON.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Não foi possível baixar seus dados agora.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="min-h-full bg-canvas">
      <header className="border-b border-ink-300/70 bg-surface">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link to={token ? '/' : '/login'} aria-label="Kalisto">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            {token ? (
              <Button variant="secondary" size="sm" onClick={() => navigate(-1)}>
                <ArrowLeft size={14} /> Voltar
              </Button>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="secondary" size="sm">Entrar</Button>
                </Link>
                <Link to="/cadastro">
                  <Button size="sm">Criar conta grátis</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6">
        <div>
          <Badge tone="brand" className="mb-2">
            <ShieldCheck size={12} /> Privacidade em linguagem simples
          </Badge>
          <h1 className="text-2xl font-semibold sm:text-3xl">O que o Kalisto guarda sobre você</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-600">
            A resposta curta: apenas os números que você cadastra. Nunca pedimos senha do banco, nunca acessamos sua
            conta bancária e não vendemos dados. Abaixo está exatamente o que fica no seu navegador e o que vai para a API.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="p-5">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-brand-100 text-brand-700">
              <Calculator size={19} />
            </span>
            <h2 className="mt-3 text-base font-semibold">1. O que fica no seu navegador</h2>
            <ul className="mt-3 space-y-2 text-sm text-ink-600">
              <li>• Simulações de financiamento, parcelamento e “posso comprar?”.</li>
              <li>• Projeções com Selic e IPCA e gráficos do painel.</li>
              <li>• Leitura de extratos CSV e planilhas Excel: o arquivo é lido localmente antes de qualquer envio.</li>
              <li>• Exportações em PDF, CSV e Excel.</li>
            </ul>
            <div className="mt-3 rounded-lg bg-canvas p-3 text-xs text-ink-600">
              <Lock size={13} className="mr-1 inline" /> Chaves locais: sessão, tema, modo privacidade, filtros e cenários.
            </div>
          </Card>

          <Card className="p-5">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
              <Database size={19} />
            </span>
            <h2 className="mt-3 text-base font-semibold">2. O que vai para a API</h2>
            <ul className="mt-3 space-y-2 text-sm text-ink-600">
              <li>• Nome, e-mail e senha (criptografada) da sua conta.</li>
              <li>• Categorias, lançamentos, orçamentos, metas, aportes e projetos que você cadastra.</li>
              <li>• Plano atual e status da assinatura.</li>
            </ul>
            <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
              <FileSpreadsheet size={13} className="mr-1 inline" /> O arquivo do extrato nunca é armazenado no servidor.
            </div>
          </Card>

          <Card className="p-5">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-red-100 text-red-700">
              <Trash2 size={19} />
            </span>
            <h2 className="mt-3 text-base font-semibold">3. Como apagar tudo</h2>
            <p className="mt-3 text-sm text-ink-600">
              Na página de configurações você exclui sua conta e todos os dados financeiros de uma vez, sem desfazer.
            </p>
            <p className="mt-2 text-sm text-ink-600">
              Para limpar só o que está no navegador, saia da conta e limpe os dados do site nas configurações do navegador.
            </p>
            <div className="mt-3">
              {token ? (
                <Button variant="danger" size="sm" onClick={() => navigate('/configuracoes?tab=account')}>
                  <Trash2 size={14} /> Ir para excluir conta
                </Button>
              ) : (
                <Link to="/cadastro" className="text-sm font-medium text-brand-700 underline">
                  Criar conta gratuita
                </Link>
              )}
            </div>
          </Card>
        </div>

        <PrivacySeal variant="full" />

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Seus dados são seus</h2>
              <p className="mt-1 text-sm text-ink-600">
                Baixe uma cópia completa em JSON ou veja a contagem do que está guardado na sua conta.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => void downloadData()} disabled={downloading}>
                <Download size={14} /> {downloading ? 'Preparando…' : 'Baixar meus dados'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (!token) {
                    navigate('/login')
                    return
                  }
                  setShowSummary((current) => !current)
                }}
              >
                <Eye size={14} /> {showSummary ? 'Ocultar o que você guarda' : 'Ver o que você guarda sobre mim'}
              </Button>
            </div>
          </div>

          {showSummary && token ? (
            <div className="mt-4">
              {summaryQuery.isLoading ? (
                <Skeleton className="h-36" />
              ) : summaryQuery.data ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-ink-600">
                    <span className="font-medium text-ink-900">{summaryQuery.data.user.name}</span>
                    <span>· {summaryQuery.data.user.email}</span>
                    <Badge tone="neutral">{planLabel(summaryQuery.data.user.plan)}</Badge>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {[
                      ['Lançamentos', summaryQuery.data.counts.transactions],
                      ['Categorias', summaryQuery.data.counts.categories],
                      ['Orçamentos', summaryQuery.data.counts.budgets],
                      ['Metas', summaryQuery.data.counts.goals],
                      ['Aportes', summaryQuery.data.counts.goalContributions],
                      ['Projetos', summaryQuery.data.counts.projects],
                      ['Tarefas', summaryQuery.data.counts.tasks],
                    ].map(([label, value]) => (
                      <div key={String(label)} className="rounded-lg bg-canvas p-3">
                        <p className="text-[11px] uppercase tracking-wide text-ink-500">{label}</p>
                        <p className="text-lg font-semibold tabular-nums">{value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="grid gap-4 text-xs sm:grid-cols-2">
                    <div className="rounded-lg border border-ink-300/70 p-3">
                      <p className="mb-1 font-semibold text-ink-800">Guardamos na API</p>
                      <ul className="space-y-1 text-ink-600">
                        {summaryQuery.data.stored.map((item) => (
                          <li key={item}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg border border-ink-300/70 p-3">
                      <p className="mb-1 font-semibold text-ink-800">Não guardamos</p>
                      <ul className="space-y-1 text-ink-600">
                        {summaryQuery.data.notStored.map((item) => (
                          <li key={item}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-ink-500">Não foi possível carregar o resumo agora.</p>
              )}
            </div>
          ) : null}
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Upload size={16} className="text-brand-600" />
            <h2 className="text-sm font-semibold">Termos em linguagem simples</h2>
          </div>
          <ul className="mt-3 space-y-2 text-sm text-ink-600">
            <li>• O Kalisto é uma ferramenta de organização e simulação. Não é banco, corretora nem consultoria de investimento.</li>
            <li>• Projeções usam taxa constante e não prometem rendimento.</li>
            <li>• Dados públicos de Selic, IPCA, câmbio e feriados vêm do Banco Central, AwesomeAPI e BrasilAPI.</li>
            <li>• Você pode pedir a exclusão da conta a qualquer momento.</li>
          </ul>
        </Card>

        <p className="pb-6 text-center text-xs text-ink-400">
          Kalisto · Finanças + qualidade de vida ·{' '}
          {user?.email ? `Sessão de ${user.email}` : 'Cálculos no seu navegador'}
        </p>
      </main>
    </div>
  )
}
