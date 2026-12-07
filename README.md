# DirectFlow — Frontend

React 19 + TypeScript + Vite + Tailwind. Pronto para deploy na Vercel.

## Rodar

```bash
npm install
npm run dev
```

Sem `VITE_API_URL`, o app roda em **modo demonstração** (dados mockados, qualquer login).
Para usar a API real:

```bash
cp .env.example .env
# edite VITE_API_URL=http://localhost:3333
```

## Build

```bash
npm run build   # tsc --noEmit && vite build
npm run preview
```

## Deploy na Vercel

1. Importe a pasta `FRONT` como projeto.
2. Framework preset: **Vite**.
3. Build: `npm run build` · Output: `dist`.
4. Variável `VITE_API_URL` (Production e Preview).
5. `vercel.json` já contém o rewrite de SPA e headers de segurança.

## Estrutura

```
src/
  app/            (reservado para providers/router, hoje em App.tsx)
  pages/          Login, Register, Onboarding, Dashboard, Flows, FlowEditor, Inbox, Contacts, Analytics, Settings
  components/     AppShell + design system (ui.tsx)
  lib/            api, mock, formatação, utils
  stores/         auth (Zustand + persist)
  styles/         globals.css (tokens + Tailwind)
```

## Design

- Primária: verde-petróleo `#0e7c66`; acento coral `#ff6b57`.
- Tipografia: Sora (títulos) + Inter (corpo).
- Tokens e componentes em `src/styles/globals.css` e `src/components/ui.tsx`.

## Rotas

`/login`, `/register`, `/onboarding`, `/`, `/flows`, `/flows/:id`, `/inbox`, `/inbox/:id`,
`/contacts`, `/analytics`, `/settings/*`.

## Notas

- O editor de fluxo usa `@xyflow/react` e hoje salva apenas em memória (a API de fluxos chega na
  Fase 2).
- O inbox em modo real está parcialmente mapeado; use o modo demonstração para avaliar UX.
- Documentação completa do produto em `../API/docs/`.
