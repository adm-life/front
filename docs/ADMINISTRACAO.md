# Ambiente administrativo e acesso por plano — Front

Este documento descreve a implementação do front do Kalisto para o ambiente administrativo,
o controle de recursos por plano e a gestão de usuários. A visão completa (API, banco e webhook)
está em `API/docs/ADMINISTRACAO.md`.

## 1. Rotas

| Rota | Acesso | Conteúdo |
| --- | --- | --- |
| `/validate` | público | Confirma o e-mail pelo token do link e já cria a sessão |
| `/gestao` | `admin` | Administração com abas |
| `/exportar` | autenticado | Exportação completa; botões desabilitados no Free |
| `/lancamentos` | recurso `transactions` | Lançamentos |
| `/orcamentos` | recurso `budgets` | Orçamentos |
| `/metas` | recurso `goals` | Metas |
| `/simuladores` | recurso `simulators` | Simuladores |
| `/projecoes` | recurso `projections` | Projeções |
| `/projetos` | recurso `projects` | Projetos/tarefas |
| `/biblioteca` | recurso `library` | Biblioteca |
| `/videos` | recurso `videos` | Vídeos |
| `/loja` | recurso `store` | Loja |

Rotas sem recurso (`/`, `/planos`, `/configuracoes`) continuam sempre acessíveis. A API também
valida os recursos; o front é a camada de experiência.

## 2. Administração (`/gestao`)

Arquivo: `src/pages/Admin.tsx`.

- Cabeçalho “Administração” + cards: total de usuários, ativos, desativados e planos ativos.
- Navegação por abas (role `tab`):
  - **Serviços**: CRUD do catálogo.
  - **Pedidos**: confirmação de pagamento/status.
  - **Usuários**: cadastro, edição, ativação/inativação/bloqueio e troca de plano.
  - **Planos**: CRUD, ativar/desativar, excluir/arquivar, benefícios e recursos.
  - **Webhooks**: últimos eventos, exibidos na aba Planos.

### Planos

Formulário: nome, código (travado ao editar), descrição, preço, posição, benefícios e switches
para cada recurso (`GET /plan/resources`). A linha mostra `N/10 recursos`, se exporta, se está
ativo e botões de energia/excluir/editar.

- Excluir com usuários: a API arquiva (`active:false`) e o front avisa.
- `free` não tem botão de excluir.
- **Verificar assinaturas**: executa `POST /plan/expire` e mostra quantas contas voltaram ao Free;
  admins e liberações manuais são preservados.

### Usuários

- “Novo usuário”: nome, e-mail, senha inicial, **tipo** (`Usuário comum`/`Administrador`), plano
  (planos cadastrados) e status.
- Editar: nome, e-mail, senha opcional, tipo, plano e status.
- Seletor rápido de plano na linha.
- Ícone de chave: abre **“Alterar senha do usuário”** para suporte/emergência, com confirmação e
  aviso para informar a nova senha por canal seguro.
- Botão ativar/desativar; o próprio admin não pode se desativar nem remover o próprio tipo admin.
- Admin não paga plano e tem todos os recursos liberados (backend faz o bypass).
- Conta desativada não loga e o token antigo recebe 403; o `SessionBootstrap` desloga ao receber 403.
- O cadastro público (`/cadastro`) cria sempre **usuário comum no Free**, com status `inactive`,
  e só libera o acesso após a confirmação em `/validate`. A tela de cadastro mostra “Confirme seu
  e-mail” com reenvio; a de login mostra o aviso e o botão de reenvio quando a API responde
  `EMAIL_NOT_VERIFIED`. A aba Administração só aparece quando o `type` retornado é `admin`; a
  promoção vem de `ADMIN_EMAILS` (`pedroorf@gmail.com` por padrão) ou do painel de um admin.
- Status no registro do usuário: `active`, `inactive` (aguardando confirmação) e `blocked`
  (bloqueado pelo admin). A lista de usuários mostra o status e o selo “E-mail pendente”.
- Todos os campos de senha (login, cadastro, redefinição, configurações e gestão) usam
  `PasswordInput`, com botão de olho para mostrar/ocultar.

## 3. Gate de recursos

Arquivos:

- `src/hooks/usePlanAccess.ts`: `GET /plan/access` com cache de 60s.
- `src/components/PlanGate.tsx`: `RequirePlanResource` e `PlanUpgradeGate`.
- `src/components/AppShell.tsx`: cadeado (`Lock`) nos itens de menu bloqueados e badge
  **Pagamento pendente** quando `access.expired`.
- `src/App.tsx`: rotas envolvidas por `RequirePlanResource`.

Enquanto o acesso carrega, a rota não bloqueia (evita piscar). A API sempre revalida o recurso.
O gate mostra o rótulo do recurso, o plano atual e CTA para `/planos`. Se a assinatura paga
venceu, `access.plan` vira `free` e os extras ficam bloqueados; a plataforma continua acessível.

## 4. Exportação

- `src/pages/Export.tsx`: botões PDF/CSV, aviso de upgrade e lista do que entra.
- `src/lib/exportAll.ts`: `assertCanExport(plan, allowed)` dentro da geração; PDF por seções e CSV
  único com coluna `secao`.
- `src/lib/export.ts`: exportações antigas (Excel/PDF do Painel e Lançamentos) também chamam a
  verificação de plano/recurso.
- Free e plano pago vencido: botões desabilitados; a API responde 403. Admin exporta.

## 5. Cliente da API

`src/lib/api.ts` adiciona:

- `api.plan.resources()`, `api.plan.access()`, `api.plan.expire()`
- `api.catalog.createPlan/updatePlan/removePlan`
- `api.users.create/update/setStatus/setPassword`
- `api.exports.capabilities/all`
- `api.webhooks.events()`

## 6. Tipos

`src/types.ts`: `UserType`, `User.type`, `PlanResource`, `PlanResources`, `PlanResourceLabels`,
`Plan.resources`, `PlanAccess` (`billingPlan`, `isAdmin`, `expired`), `AdminUser.type/status`,
`ExportCapabilities.resources`.

## 7. Verificação

- Free: `/exportar` desabilitado, `/export/all` 403, recursos padrão liberados.
- Admin desliga um recurso: menu com cadeado, rota com `PlanUpgradeGate`, API 403.
- Admin cria/edita plano, altera recursos, ativa/desativa e exclui/arquiva.
- Admin cria usuário (já confirmado e ativo), escolhe o tipo, edita, bloqueia (login e token
  bloqueados), reativa e troca plano.
- Admin redefine a senha pela chave: senha antiga deixa de funcionar, a nova entra; o plano pode ser
  trocado no seletor da linha.
- Usuário `type=admin` não paga e acessa todos os recursos, mesmo em plano Free.
- Assinatura vencida: badge “Pagamento pendente”, extras bloqueados, Free continua acessível.
- PDF/CSV gerados no Basic/Pro/Admin; Excel/PDF antigos também respeitam o plano.
- `tsc` e build sem erros.
