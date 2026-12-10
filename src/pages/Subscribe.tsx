import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Check,
  CreditCard,
  Download,
  FileUp,
  LineChart,
  ShieldCheck,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react'
import { Logo } from '@/components/Logo'
import { formatCurrencyRaw } from '@/lib/format'

/* ---------------------------------------------------------------------------
 * Checkout da Cakto.
 * Enquanto os links não existem, o botão abre um e-mail — nada quebra.
 * Troque pelas URLs dos produtos na Cakto quando estiverem criados.
 * ------------------------------------------------------------------------ */
const CHECKOUT = {
  basic: 'mailto:contato@kalisto.com.br?subject=Quero%20assinar%20o%20Kalisto%20Basic',
  pro: 'mailto:contato@kalisto.com.br?subject=Quero%20assinar%20o%20Kalisto%20Pro',
}

const PAINS = [
  'Chega o dia 20 e o cartão já está no limite — e eu não sei dizer onde gastei.',
  'Anoto tudo numa planilha que vive desatualizada, então acabo chutando.',
  'Deixei de parcelar por medo, não porque o número dizia que não cabia.',
  'Toda meta de guardar dinheiro termina em “mês que vem eu começo”.',
]

const STEPS = [
  {
    icon: Wallet,
    title: 'Registre sem atrito',
    text: 'Lance o que gastou em segundos ou importe o extrato. Categorias prontas, sem digitação infinita.',
  },
  {
    icon: BarChart3,
    title: 'Enxergue o mês inteiro',
    text: 'Cada categoria tem um teto. O Kalisto avisa em 80% e de novo em 100%, antes de o dinheiro acabar.',
  },
  {
    icon: LineChart,
    title: 'Decida com número',
    text: 'Simule a parcela do financiamento e veja a projeção dos próximos meses antes de assinar qualquer coisa.',
  },
]

const FEATURES = [
  { icon: AlertTriangle, title: 'Alerta antes de estourar', text: 'Aviso em 80% e 100% do orçamento de cada categoria.' },
  { icon: Wallet, title: 'Lançamentos ilimitados', text: 'Quantas contas e categorias você precisar, sem plano travado.' },
  { icon: Target, title: 'Metas e projetos', text: 'Guarde para a viagem, a reserva e o que mais importa — com progresso visível.' },
  { icon: CreditCard, title: 'Simulador de financiamento', text: 'Compare parcela, juros e prazo antes de assumir a dívida.' },
  { icon: LineChart, title: 'Projeções de saldo', text: 'Veja como o mês fecha e o que acontece se você mudar um gasto.' },
  { icon: Download, title: 'Exportação em PDF e CSV', text: 'Seus dados são seus: baixe tudo quando quiser (Basic e Pro).' },
]

const PLANS = [
  {
    code: 'free',
    name: 'Free',
    price: 0,
    tagline: 'Para organizar o básico hoje',
    features: [
      'Lançamentos e categorias ilimitados',
      'Painel do mês com saldo e evolução',
      'Acesso pelo navegador, sem instalar',
    ],
    cta: 'Criar conta grátis',
    href: '/cadastro',
    highlight: false,
  },
  {
    code: 'basic',
    name: 'Basic',
    price: 29.9,
    tagline: 'Para quem quer orçamento e exportação',
    features: [
      'Tudo do Free',
      'Orçamentos com teto por categoria e alertas',
      'Exportação completa em PDF e CSV',
    ],
    cta: 'Assinar o Basic',
    href: CHECKOUT.basic,
    highlight: true,
  },
  {
    code: 'pro',
    name: 'Pro',
    price: 59.9,
    tagline: 'Para quem quer acompanhamento',
    features: [
      'Tudo do Basic',
      'Metas e projetos com progresso',
      'Simuladores e projeções',
      'Biblioteca e vídeos',
    ],
    cta: 'Assinar o Pro',
    href: CHECKOUT.pro,
    highlight: false,
  },
]

const FAQ = [
  {
    q: 'É assinatura ou pagamento único?',
    a: 'É assinatura mensal. O valor é cobrado a cada mês e renova automaticamente até você cancelar. Não existe fidelidade nem multa.',
  },
  {
    q: 'Posso cancelar quando quiser?',
    a: 'Sim. O cancelamento é feito pelo próprio checkout ou pelo suporte, sem burocracia. Você continua com acesso até o fim do período já pago.',
  },
  {
    q: 'Preciso instalar algo?',
    a: 'Não. O Kalisto funciona no navegador, no computador e no celular. Você entra com e-mail e senha e seus dados estão lá.',
  },
  {
    q: 'Qual a diferença entre Basic e Pro?',
    a: 'O Basic libera exportação completa, importação de extratos e cenários salvos. O Pro acrescenta um encontro trimestral de acompanhamento, curadoria de conteúdos e condições especiais em consultorias.',
  },
  {
    q: 'Tenho 7 dias de garantia?',
    a: 'Sim. Se não fizer sentido para você, basta pedir o reembolso em até 7 dias da primeira cobrança e devolvemos o valor integral.',
  },
  {
    q: 'Meus dados financeiros ficam seguros?',
    a: 'Ficam na sua conta, protegidos por senha e confirmação de e-mail. Você pode exportar ou apagar tudo quando quiser, e nunca vendemos seus dados.',
  },
]

export function Subscribe() {
  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Kalisto — coloque seu dinheiro em órbita'
    const description = document.querySelector('meta[name="description"]')
    const previousDescription = description?.getAttribute('content') ?? null
    description?.setAttribute(
      'content',
      'Assinatura mensal do Kalisto: saiba quanto ainda pode gastar, receba alerta antes do orçamento estourar e simule financiamentos. Cancele quando quiser.',
    )
    return () => {
      document.title = previousTitle
      if (description && previousDescription !== null) description.setAttribute('content', previousDescription)
    }
  }, [])

  return (
    <div className="min-h-screen scroll-smooth bg-canvas text-ink-900">
      {/* topo */}
      <header className="sticky top-0 z-30 border-b border-ink-300/60 bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <Link to="/assinar" aria-label="Kalisto">
            <Logo />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-ink-600 md:flex">
            <a className="transition-colors hover:text-ink-900" href="#problema">
              O problema
            </a>
            <a className="transition-colors hover:text-ink-900" href="#como-funciona">
              Como funciona
            </a>
            <a className="transition-colors hover:text-ink-900" href="#planos">
              Planos
            </a>
            <a className="transition-colors hover:text-ink-900" href="#duvidas">
              Dúvidas
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="rounded-lg px-3 py-2 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-300/20 hover:text-ink-900"
            >
              Entrar
            </Link>
            <a
              href="#planos"
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
            >
              Começar
            </a>
          </div>
        </div>
      </header>

      {/* hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_85%_0%,rgba(18,161,131,0.16),transparent_70%)]"
        />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-800">
              <Sparkles size={13} /> Assinatura mensal · 7 dias de garantia
            </p>

            <h1 className="mt-5 font-display text-4xl font-bold leading-[1.1] text-ink-900 sm:text-5xl">
              O mês acaba antes do dinheiro — e você ainda não sabe{' '}
              <span className="text-brand-700">para onde ele foi</span>.
            </h1>

            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-600">
              O Kalisto junta tudo em uma tela: quanto ainda pode gastar, qual orçamento está perto do
              limite e se a próxima parcela cabe no seu ano. Sem planilha, sem instalar nada.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#planos"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3.5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
              >
                Quero assumir o controle <ArrowRight size={18} />
              </a>
              <Link
                to="/cadastro"
                className="inline-flex items-center gap-2 rounded-xl border border-ink-300 px-6 py-3.5 text-base font-semibold text-ink-800 transition-colors hover:bg-ink-300/20"
              >
                Começar grátis
              </Link>
            </div>

            <p className="mt-4 flex items-center gap-2 text-sm text-ink-500">
              <ShieldCheck size={15} className="text-brand-600" />
              Sem cartão no Free · cancele quando quiser · pagamento pela Cakto
            </p>
          </div>

          {/* painel ilustrativo */}
          <div className="relative mx-auto w-full max-w-md">
            <div className="rounded-2xl border border-ink-300/70 bg-surface p-5 shadow-xl shadow-ink-900/5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Dezembro</p>
                  <p className="font-display text-2xl font-semibold text-ink-900">Seu mês em uma tela</p>
                </div>
                <span className="rounded-lg bg-brand-100 px-2 py-1 text-xs font-semibold text-brand-800">
                  em dia
                </span>
              </div>

              <div className="mt-5 space-y-4">
                {[
                  { label: 'Alimentação', used: 82, tone: 'bg-brand-500' },
                  { label: 'Transporte', used: 45, tone: 'bg-brand-400' },
                  { label: 'Lazer', used: 96, tone: 'bg-accent-400' },
                ].map((item) => (
                  <div key={item.label}>
                    <div className="mb-1.5 flex items-baseline justify-between text-sm">
                      <span className="font-medium text-ink-700">{item.label}</span>
                      <span className="tabular-nums text-ink-500">{item.used}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-ink-300/40">
                      <div className={`h-full rounded-full ${item.tone}`} style={{ width: `${item.used}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-xl bg-brand-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-800">
                  Ainda disponível até dia 31
                </p>
                <p className="mt-1 font-display text-3xl font-semibold text-brand-900">
                  {formatCurrencyRaw(1240)}
                </p>
                <p className="mt-1 text-xs text-brand-700">
                  Lazer em 96% — restam {formatCurrencyRaw(32)} na categoria.
                </p>
              </div>
            </div>

            <div className="absolute -bottom-5 -left-4 hidden rounded-xl border border-ink-300/70 bg-surface px-4 py-3 shadow-lg sm:block">
              <p className="text-xs font-semibold text-ink-500">Projeção jan–jun</p>
              <p className="font-display text-lg font-semibold text-brand-700">saldo +{formatCurrencyRaw(3180)}</p>
            </div>
          </div>
        </div>
      </section>

      {/* dor */}
      <section id="problema" className="bg-brand-900 py-16 text-brand-50 sm:py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="max-w-2xl font-display text-3xl font-semibold leading-tight text-white sm:text-4xl">
            Se você reconhece alguma dessas cenas, o problema não é falta de disciplina.
          </h2>

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {PAINS.map((pain) => (
              <blockquote
                key={pain}
                className="rounded-xl border border-white/10 bg-white/[0.04] p-5 text-base leading-relaxed text-brand-50/90"
              >
                “{pain}”
              </blockquote>
            ))}
          </div>

          <p className="mt-8 max-w-2xl text-lg leading-relaxed text-brand-100">
            Falta visibilidade. Quando o mês inteiro está na tela — com teto por categoria e projeção do
            que vem — a decisão de hoje deixa de ser chute.
          </p>
        </div>
      </section>

      {/* como funciona */}
      <section id="como-funciona" className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5">
          <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">Como funciona</p>
          <h2 className="mt-3 max-w-2xl font-display text-3xl font-semibold leading-tight text-ink-900 sm:text-4xl">
            Três passos entre “não sei” e “cabe no meu mês”.
          </h2>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <div key={step.title} className="relative rounded-2xl border border-ink-300/60 bg-surface p-6">
                <span className="absolute right-6 top-6 font-display text-4xl font-bold text-ink-300/60">
                  {index + 1}
                </span>
                <step.icon size={22} className="text-brand-600" />
                <h3 className="mt-4 font-display text-lg font-semibold text-ink-900">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* recursos */}
      <section className="border-y border-ink-300/60 bg-surface/60 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="max-w-2xl font-display text-3xl font-semibold leading-tight text-ink-900 sm:text-4xl">
            O que fica na sua mão depois de assinar
          </h2>

          <div className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="flex gap-4">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
                  <feature.icon size={18} />
                </span>
                <div>
                  <h3 className="font-semibold text-ink-900">{feature.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-600">{feature.text}</p>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-10 flex items-center gap-2 text-sm text-ink-500">
            <FileUp size={15} className="text-brand-600" />
            Já usa uma planilha? No Basic você importa o extrato e não digita tudo de novo.
          </p>
        </div>
      </section>

      {/* planos */}
      <section id="planos" className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">Planos</p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-ink-900 sm:text-4xl">
              Comece grátis. Assine quando quiser mais.
            </h2>
            <p className="mt-3 text-base text-ink-600">
              Todos os planos são assinatura mensal, sem fidelidade. Você pode começar no Free e mudar
              depois sem perder nada.
            </p>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.code}
                className={
                  plan.highlight
                    ? 'relative rounded-2xl border-2 border-brand-600 bg-surface p-6 shadow-lg shadow-brand-900/5'
                    : 'relative rounded-2xl border border-ink-300/70 bg-surface p-6'
                }
              >
                {plan.highlight ? (
                  <span className="absolute -top-3 left-6 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                    Mais escolhido
                  </span>
                ) : null}

                <h3 className="font-display text-xl font-semibold text-ink-900">{plan.name}</h3>
                <p className="mt-1 text-sm text-ink-500">{plan.tagline}</p>

                <p className="mt-4 flex items-baseline gap-1">
                  <span className="font-display text-4xl font-bold text-ink-900">
                    {plan.price === 0 ? 'R$ 0' : formatCurrencyRaw(plan.price)}
                  </span>
                  <span className="text-sm text-ink-500">{plan.price === 0 ? 'para sempre' : '/mês'}</span>
                </p>

                <a
                  href={plan.href}
                  className={
                    plan.highlight
                      ? 'mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700'
                      : 'mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-ink-300 px-4 py-3 text-sm font-semibold text-ink-800 transition-colors hover:bg-ink-300/20'
                  }
                >
                  {plan.cta} <ArrowRight size={16} />
                </a>

                <ul className="mt-6 space-y-2.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-2 text-sm text-ink-600">
                      <Check size={16} className="mt-0.5 shrink-0 text-brand-600" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <p className="mt-6 text-sm text-ink-500">
            Cobrança recorrente mensal, renovada automaticamente. Cancele quando quiser — o acesso segue
            até o fim do período pago. 7 dias de garantia na primeira cobrança.
          </p>
        </div>
      </section>

      {/* dúvidas */}
      <section id="duvidas" className="border-t border-ink-300/60 bg-surface/60 py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">Dúvidas</p>
            <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-ink-900">
              O que costumam perguntar antes de assinar
            </h2>
            <p className="mt-3 text-sm text-ink-600">
              Ficou algo de fora? Escreva para{' '}
              <a className="font-semibold text-brand-700 underline-offset-2 hover:underline" href="mailto:contato@kalisto.com.br">
                contato@kalisto.com.br
              </a>
              .
            </p>
          </div>

          <div className="divide-y divide-ink-300/60 rounded-2xl border border-ink-300/60 bg-surface">
            {FAQ.map((item) => (
              <details key={item.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-ink-900">
                  {item.q}
                  <span className="text-ink-400 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* fechamento */}
      <section className="bg-brand-900 py-16 text-brand-50 sm:py-20">
        <div className="mx-auto max-w-3xl px-5 text-center">
          <h2 className="font-display text-3xl font-semibold leading-tight text-white sm:text-4xl">
            O próximo mês pode ser o primeiro em que você sabe exatamente onde o dinheiro foi.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-brand-100">
            Comece de graça hoje. Se quiser mais controle, o Basic libera exportação, importação de
            extratos e cenários salvos por {formatCurrencyRaw(29.9)} por mês.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to="/cadastro"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-base font-semibold text-brand-900 transition-colors hover:bg-brand-50"
            >
              Criar conta grátis <ArrowRight size={18} />
            </Link>
            <a
              href="#planos"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-white/10"
            >
              Ver planos
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t border-ink-300/60 bg-canvas py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 sm:flex-row">
          <Logo />
          <div className="flex flex-wrap items-center justify-center gap-5 text-sm text-ink-500">
            <Link className="hover:text-ink-900" to="/login">
              Entrar
            </Link>
            <Link className="hover:text-ink-900" to="/cadastro">
              Criar conta
            </Link>
            <a className="hover:text-ink-900" href="mailto:contato@kalisto.com.br">
              contato@kalisto.com.br
            </a>
          </div>
          <p className="text-xs text-ink-400">Kalisto · finanças pessoais sob controle</p>
        </div>
      </footer>
    </div>
  )
}
