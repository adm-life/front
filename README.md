# Kalisto — Frontend

Interface do **Kalisto**, uma plataforma de auto-organização financeira e qualidade de vida.
Todo cálculo — saldos, 50-30-20, PRICE/SAC, CET aproximado, projeções com Selic/IPCA, comparação
à vista × parcelado, importação de CSV e exportação PDF/CSV/Excel — roda no navegador. A API guarda
apenas os dados brutos.

Documentação do ambiente administrativo, planos e recursos: [`docs/ADMINISTRACAO.md`](docs/ADMINISTRACAO.md).

## Stack

- React 19 + TypeScript + Vite
- Tailwind CSS (tema próprio: verde-petróleo + dourado)
- React Router 7, TanStack Query, Zustand
- Recharts (gráficos), SheetJS (`xlsx`), jsPDF + autotable, PapaParse
- YouTube IFrame para os vídeos

## Rodar

```bash
npm install
npm run dev
```

O Vite sobe em `http://localhost:5173` e encaminha `/api` para `http://localhost:2222` (proxy).
A API precisa estar rodando (`../API`).

Para apontar para outra API:

```bash
cp .env.example .env
# VITE_API_URL=https://sua-api.exemplo.com
```

## Build

```bash
npm run build   # tsc --noEmit && vite build
npm run preview
```

## Deploy na Vercel

1. Importe a pasta `FRONT` como projeto (preset **Vite**).
2. Build `npm run build`, output `dist`.
3. Defina `VITE_API_URL` em Production e Preview.
4. `vercel.json` já contém o rewrite de SPA e os headers de segurança.

## Rotas

| Rota | Tela |
| --- | --- |
| `/login`, `/cadastro` | Entrar / criar conta (cadastro exige confirmação de e-mail) |
| `/validate` | Ativa a conta pelo link de confirmação (válido por 30 min) |
| `/esqueci-senha`, `/redefinir-senha` | Recuperação de senha |
| `/` | Painel: saldo do mês, donut por categoria, evolução 6 meses, 50-30-20, alertas |
| `/lancamentos` | CRUD, filtros, status, importação CSV, exportação |
| `/orcamentos` | Tetos por categoria (mensal ou recorrente) com alertas 80%/100% |
| `/metas` | Metas com aportes e prazo |
| `/simuladores` | Financiamento PRICE/SAC, “vale a pena parcelar?” com Selic, “posso comprar?” com a sua sobra típica e “valor real” (parcelas + entrada + juros simples/compostos + taxas, com CET) |
| `/projecoes` | “Quanto terei” e “quanto preciso”, com IPCA |
| `/projetos` | Kanban de projetos pessoais vinculados a metas |
| `/biblioteca` | Livros gratuitos/domínio público (links de PDF) |
| `/videos` | Trilhas: Finanças, Saúde e bem-estar, Estilo e vestimenta |
| `/loja` | Cursos, orientações, acompanhamentos e consultorias |
| `/planos` | Plano atual, comparação de planos e histórico de compras |
| `/exportar` | Exportação completa dos dados em PDF/CSV (Basic e Pro; Free vê os botões desabilitados) |
| `/configuracoes` | Perfil, senha, categorias 50-30-20, dados públicos, exclusão de conta |
| `/curadoria` | Exclusivo para `admin`: gerencia livros e vídeos |
| `/gestao` | Exclusivo para `admin`: administração de serviços, pedidos, usuários, planos, recursos e webhooks |

## Estrutura

```
src/
  components/   AppShell, AuthLayout, Logo, MonthPicker, PlanGate, design system (ui.tsx)
  hooks/        usePlanAccess (recursos efetivos do plano)
  lib/          api (cliente tipado), finance (cálculos), csv, export (relatórios),
                exportAll (PDF/CSV completos), format, catalog, utils
  pages/        uma página por rota + modais de lançamento/importação/administração
  stores/       auth (Zustand + persist em kalisto.auth), theme (modo claro/escuro)
  styles/       globals.css (variáveis do tema claro/escuro)
  types.ts      contrato de dados espelhando a API
docs/            ADMINISTRACAO.md (ambiente admin, planos e recursos)
```

## Regras importantes

- Sessão: JWT de 7 dias em `localStorage` (chave `kalisto.auth`), enviado como
  `Authorization: Bearer`.
- Tema: o botão na barra superior alterna claro/escuro e salva em `kalisto.theme`. Na primeira
  visita o tema segue o sistema (`prefers-color-scheme`), e o CSS aplica antes do primeiro render
  para não piscar.
- Privacidade: o botão de olho esconde os valores em reais na tela (chave `kalisto.privacy`).
  É só visual, não bloqueia nada. Não há biometria; se um dia houver verificação em duas etapas,
  será por e-mail e sempre opcional.
- Radar de assinaturas (painel) e “Posso comprar?” (simuladores) rodam sobre o histórico já
  carregado, no navegador — nada novo vai para a API.
- “Valor real” (simuladores) descobre o valor do produto a partir da entrada + parcelas, com juros
  simples ou compostos e taxas (TAC, IOF, seguro, registro) financiadas ou na entrada. Mostra o CET
  e compara com o preço à vista. Também é 100% no navegador.
- Plano do usuário vem no `user.plan` (`free` por padrão; `plus` antigo é exibido como Basic).
  A loja mostra `owned`/`accessUrl` apenas para serviços comprados; a confirmação do pagamento é
  feita em `/gestao`.
- Cada plano libera um conjunto de **recursos** (`transactions`, `budgets`, `goals`, `projects`,
  `simulators`, `projections`, `library`, `videos`, `store`, `exportData`). O admin liga/desliga
  em `/gestao` → Planos. O menu mostra cadeado nos recursos bloqueados e a rota exibe a tela de
  upgrade; a API também responde 403.
- Usuário tem `type` (`admin`/`user`). **Admin não paga plano** e acessa todos os recursos; o tipo
  é editável em `/gestao` → Usuários (o próprio admin não pode se rebaixar).
- Assinatura paga vencida: o usuário volta aos recursos do Free (badge “Pagamento pendente”), sem
  perder o acesso à plataforma. A aba Planos tem **Verificar assinaturas** para rodar a rotina.
- Cadastro: cria a conta como `inactive` e envia um link para `/validate` (30 min). O login só
  libera depois da confirmação; na tela de login há “Reenviar link de confirmação”.
- Administração: `/gestao` permite criar/editar/excluir/ativar/desativar planos, cadastrar/editar
  usuários, definir tipo, redefinir senha (suporte), ativar/inativar/bloquear contas, trocar planos
  e acompanhar webhooks. Conta bloqueada não loga e o token antigo perde acesso.
- Exportação: Free não exporta; Basic e Pro exportam tudo. Os botões de `/exportar` ficam
  desabilitados para o Free e as funções de geração (`lib/exportAll`) verificam o plano antes de
  criar o arquivo. A API também recusa `/export/all` sem o direito, então a proteção não depende
  só da interface.
- `status: paid` entra nos saldos realizados; `pending` fica como compromisso e aparece nos
  alertas.
- Orçamentos: `month: "YYYY-MM"` vale para um mês; `month: null` é recorrente. O alerta de 80%
  e o estouro de 100% são calculados no cliente.
- A classificação 50-30-20 vem do grupo (`needs`/`wants`/`savings`) de cada categoria.
- Selic/CDI vêm do BCB; IPCA é acumulado dos últimos 12 meses; câmbio da AwesomeAPI; feriados da
  BrasilAPI. Tudo com fallback manual quando a fonte está indisponível.
- A biblioteca e as trilhas de vídeo são públicas para leitura; somente `admin` escreve.
