# OrbeSaldo — Frontend

Interface do **OrbeSaldo**, uma plataforma de auto-organização financeira e qualidade de vida.
Todo cálculo — saldos, 50-30-20, PRICE/SAC, CET aproximado, projeções com Selic/IPCA, comparação
à vista × parcelado, importação de CSV e exportação PDF/Excel — roda no navegador. A API guarda
apenas os dados brutos.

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
| `/login`, `/cadastro` | Entrar / criar conta |
| `/esqueci-senha`, `/redefinir-senha` | Recuperação de senha |
| `/` | Painel: saldo do mês, donut por categoria, evolução 6 meses, 50-30-20, alertas |
| `/lancamentos` | CRUD, filtros, status, importação CSV, exportação |
| `/orcamentos` | Tetos por categoria (mensal ou recorrente) com alertas 80%/100% |
| `/metas` | Metas com aportes e prazo |
| `/simuladores` | Financiamento PRICE/SAC + “vale a pena parcelar?” com Selic |
| `/projecoes` | “Quanto terei” e “quanto preciso”, com IPCA |
| `/projetos` | Kanban de projetos pessoais vinculados a metas |
| `/biblioteca` | Livros gratuitos/domínio público (links de PDF) |
| `/videos` | Trilhas: Finanças, Saúde e bem-estar, Estilo e vestimenta |
| `/configuracoes` | Perfil, senha, categorias 50-30-20, dados públicos, exclusão de conta |
| `/curadoria` | Exclusivo para `admin`: gerencia livros e vídeos |

## Estrutura

```
src/
  components/   AppShell, AuthLayout, Logo, MonthPicker, design system (ui.tsx)
  lib/          api (cliente tipado), finance (cálculos), csv, export, format, utils
  pages/        uma página por rota + modais de lançamento/importação
  stores/       auth (Zustand + persist em orbesaldo.auth)
  styles/       globals.css
  types.ts      contrato de dados espelhando a API
```

## Regras importantes

- Sessão: JWT de 7 dias em `localStorage` (chave `orbesaldo.auth`), enviado como
  `Authorization: Bearer`.
- `status: paid` entra nos saldos realizados; `pending` fica como compromisso e aparece nos
  alertas.
- Orçamentos: `month: "YYYY-MM"` vale para um mês; `month: null` é recorrente. O alerta de 80%
  e o estouro de 100% são calculados no cliente.
- A classificação 50-30-20 vem do grupo (`needs`/`wants`/`savings`) de cada categoria.
- Selic/CDI vêm do BCB; IPCA é acumulado dos últimos 12 meses; câmbio da AwesomeAPI; feriados da
  BrasilAPI. Tudo com fallback manual quando a fonte está indisponível.
- A biblioteca e as trilhas de vídeo são públicas para leitura; somente `admin` escreve.
