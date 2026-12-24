# Decisions (ADRs)

Decisões arquiteturais registradas para responder **"por que foi feito assim?"** — o
conhecimento que antes estava espalhado em comentários "intencional, não é bug" dentro do
`CLAUDE.md`. As specs de `capabilities/` linkam para cá quando uma decisão explica o
comportamento; um ADR nunca duplica o "como funciona" — isso fica na spec.

Convenção: numerar sequencialmente (`0001`, `0002`, …), nome em kebab-case, `status` no
frontmatter (`accepted` ou `superseded`). Se uma decisão for revertida, marcar
`superseded` e apontar `superseded_by` — nunca apagar.

| ADR | Decisão |
| --- | --- |
| [0001](0001-canvas-login-e-token-vault.md) | Canvas é provedor de login **e** integração de API; token no Vault |
| [0002](0002-favoritos-default.md) | Cursos favoritos como default no CourseBrowser |
| [0003](0003-botao-ver-atividades.md) | Linha da tabela não é link; botão "Ver atividades" na célula de ações |
| [0004](0004-margem-5min-refresh.md) | Margem de segurança de 5 min no refresh do token do Canvas |
| [0005](0005-validacao-duas-camadas.md) | Validação estrutural bloqueante × schema não-bloqueante |
| [0006](0006-chaves-ia-write-only.md) | Chaves de IA nunca retornam em texto plano (write-only) |
| [0007](0007-ai-integrations-multi-instancia.md) | `ai_integrations` multi-instância substitui `ai_provider_keys` |
| [0008](0008-postgres-realtime-migracao.md) | IndexedDB → Postgres + Realtime; Google Drive sync removido |
| [0009](0009-tokens-github-google-navegador.md) | Token GitHub/Google no navegador, distinto do Canvas |
| [0010](0010-home-painel-sobre.md) | Home vira painel de widgets; pitch/features movidos para `/sobre` |
| [0011](0011-soft-delete-vs-delete.md) | Soft delete (workspaces/projects/tasks) × DELETE físico (shortcuts etc.) |
| [0012](0012-workspace-base-sintetico.md) | Workspace "Base" é sintético, nunca um registro |
| [0013](0013-distribuicao-pares-por-grupos.md) | Avaliação por pares entre grupos por deslocamento circular; "refazer" como diff |
| [0014](0014-consolidacao-avaliacao-por-pares.md) | Consolidação de pares: média na escala da atividade, penalidade proporcional, envio por aluno |
| [0015](0015-cache-local-tanstack-query.md) | Cache local por usuário com TanStack Query persistido em IndexedDB; validade por volatilidade |
| [0016](0016-refresh-single-flight-leituras-paralelas.md) | Refresh do token Canvas single-flight; leituras paralelas com concorrência limitada, escritas sequenciais |
| [0017](0017-cache-local-tarefas-e-ambientes.md) | Tarefas, projetos e ambientes espelhados no cache local; pinta do cache e revalida |
| [0018](0018-renomeacao-identificadores-vertice.md) | Identificadores de armazenamento renomeados para `vertice`, com migração no cliente |
| [0019](0019-questoes-abertas.md) | Questões abertas (`question_type`) no import e na geração por IA |
| [0020](0020-preview-html-iframe-sandbox.md) | Preview fiel do HTML das questões em `iframe` sandbox, folha sempre clara |
| [0021](0021-selecao-multipla-de-workspaces.md) | Seleção múltipla de workspaces ativos; Base exclusiva; união dos recursos |
| [0022](0022-pendencias-do-aluno-todo-canvas.md) | Pendências do aluno via `todo` + `missing_submissions` do Canvas |
| [0023](0023-ordem-cronologica-no-curso.md) | Ordem cronológica no curso: atividades por prazo, aba Arquivos por envio, última mensagem |
| [0024](0024-rede-isolada-por-stack-no-dokploy.md) | Rede isolada por stack no Dokploy; alias único `vertice-kong` evita colisão de DNS entre stacks |
| [0025](0025-nomes-exclusivos-no-dokploy.md) | Nomes exclusivos no Dokploy (`vertice-app`, `vertice-kong`, upstreams do Kong); substitui a 0024 |
| [0026](0026-login-canvas-pela-conta-vinculada.md) | Login pelo Canvas entra na conta Google/GitHub já vinculada ao mesmo ID do Canvas |
| [0027](0027-sistema-de-roles-e-visao-ativa.md) | Sistema de roles e visão ativa (Professor vs. Aluno) a partir de `/users/self/enrollments` — substituído por 0034 |
| [0027](0027-iago-analista-de-requisitos-para-backlog.md) | Iago (webtech-flow) como analista de requisitos para o backlog; projeto em `projects/vertice/` |
| [0028](0028-roles-granulares-e-guardas-api.md) | Roles granulares (5 papéis), matriz centralizada, guardas `requireRole` em APIs e `ROLES_ENABLED` |
| [0029](0029-escopo-notas-sis-e-aprovacao.md) | Consolidação de notas: escopo SIS (com fallback), aprovação = 60 % dos pontos |
| [0032](0032-pesos-e-descartes-nas-notas.md) | Notas: pesos de grupo e regras de descarte do Canvas (modo `canvas`, escala 0–100), refina a 0029 |
| [0033](0033-bento-por-escopo-de-rota.md) | Design System Bento adotado por escopo de rota (`.ds-bento`), começando por Cursos e Mensagens |
| [0034](0034-visao-global-do-canvas-tools.md) | Visão Professor/Aluno do Canvas Tools por conta, no switch do Topbar; um papel só fica cravado |
| [0035](0035-sidebar-clara-no-escopo-de-cursos.md) | Sidebar clara no tema claro dentro do escopo `.courses-bento` (Cursos e Mensagens) |
| [0036](0036-aguardando-sua-resposta.md) | Regra do selo "Aguardando sua resposta" (conversa pequena + sinal de expectativa) |
| [0037](0037-mensagem-em-janela-propria.md) | Mensagem abre em janela própria do navegador, sem shell e sem persistir cache |
| [0038](0038-bento-global-em-cursos-e-mensagens.md) | Cursos e Mensagens usam os tokens globais do Bento e o shell comum (substitui 0033 e 0035) |
