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
| `/login`, `/cadastro` | Entrar / criar conta (validação em linha; cadastro exige confirmação de e-mail) |
| `/validate` | Ativa a conta pelo link de confirmação (válido por 30 min) |
| `/esqueci-senha`, `/redefinir-senha` | Recuperação de senha |
| `/privacidade` | Página pública de privacidade (3 blocos), baixar dados e o que você guarda sobre mim |
| `/meta/:token` | Acompanhamento público somente-leitura de uma meta compartilhada |
| `/` | Painel: saldo herói, alertas e pendências primeiro, sua semana, semanas em órbita, mês que vem comprometido, fechamento com sobra → aporte, raio-x em PDF, categorias, 50-30-20, evolução 6 meses com rótulos diretos, onboarding e checklist |
| `/lancamentos` | CRUD, filtros lembrados + chips, atalhos `/` e `n`, importação CSV/Excel com prévia de 5 linhas, parcelamento, exportação |
| `/orcamentos` | Tetos por categoria com sugestão realista (média de 3 meses), marcos 80%/100%, alertas com ícone e texto |
| `/metas` | Metas com aporte sugerido, reserva de emergência (3/6/12 meses), aportes, compartilhamento de progresso e “virar projeto” |
| `/simuladores` | Financiamento PRICE/SAC (frase-resumo, copiar, compartilhar imagem 1080x1350, virar meta + projeto), “vale a pena parcelar?”, “posso comprar?” com semáforo de 3 estados e “valor real”; comparador de cenários A x B |
| `/projecoes` | “Quanto terei” e “quanto preciso” com IPCA, hierarquia de números, ajuste de prazo, explicação Selic/juro real, salvar cenário e transformar em meta |
| `/projetos` | Kanban em 4 colunas (Quero fazer, Planejando, Fazendo, Feito) com meta vinculada e percentual |
| `/biblioteca` | Livros gratuitos/domínio público (links de PDF) |
| `/videos` | Trilhas: Finanças, Saúde e bem-estar, Estilo e vestimenta |
| `/loja` | Cursos, orientações, acompanhamentos e consultorias |
| `/planos` | Plano atual, comparação de planos e histórico de compras |
| `/exportar` | Exportação completa em PDF/CSV, modelo de importação e planilha com painel e fórmulas (Basic e Pro) |
| `/configuracoes` | Perfil, senha, categorias 50-30-20, rituais (sequência, resumo semanal, notificações PWA), privacidade, dados públicos, exclusão de conta |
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
- Onboarding, diagnóstico, checklist e modo exemplo (dados fictícios marcados com `isDemo`, removíveis em um clique).
- PWA: `public/sw.js` guarda apenas o app shell e arquivos estáticos; nenhuma resposta da API entra em cache. O botão “Instalar Kalisto” aparece quando o navegador oferece instalação. Notificações do navegador são opt-in (contas vencendo e teto em 80%), sem marketing.
- Sequência leve “semanas em órbita”: privada por padrão, pausável e com congelamento de 1 semana; cálculo no `GET /users/me/streak`.
- Cenários de simulação ficam no `localStorage` (`kalisto.scenarios.<userId>`) e alimentam o comparador A x B.
- `prefers-reduced-motion` desliga giros, animações e transições longas; contraste do texto secundário e alvos de toque de 44 px no celular foram ajustados.
