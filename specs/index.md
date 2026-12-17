# Índice de specs

Manifesto do Vértice. **Este arquivo é sempre carregado** (é a porta de entrada). Para uma
demanda, ache aqui a capacidade afetada e leia só as specs dela — ou resolva o bundle via
`npm run spec -- "<demanda>"`.

Legenda: `canvas` · `ai` · `data` · `frontend` (domínios de produto) · `backend` ·
`ux` · `devops` (papéis técnicos) · `cli` (ferramenta de linha de comando).

## Platform (fundamentos transversais)

| Spec | Domínio | Status | Resumo |
| --- | --- | --- | --- |
| [overview.md](platform/overview.md) | frontend | implemented | O que é o Vértice, stack e a migração Fase 1/2 (Supabase Auth, Postgres, Realtime) |
| [routing-and-shell.md](platform/routing-and-shell.md) | frontend | implemented | Route groups, proxy/matcher, shell dashboard, PWA/service worker |
| [auth-and-session.md](platform/auth-and-session.md) | frontend | implemented | Login via Supabase Auth (Google/GitHub/Canvas/passkey), sessão e gate |
| [canvas-integration.md](platform/canvas-integration.md) | canvas | implemented | Token do Canvas no Postgres (`integrations`+Vault), refresh e gate |
| [oauth-connections.md](platform/oauth-connections.md) | frontend | implemented | Conexões GitHub/Google (OAuth próprio, token no navegador) |
| [data-storage.md](platform/data-storage.md) | data | implemented | Onde cada dado vive: Postgres+RLS, Vault, IndexedDB, Realtime |
| [validation-model.md](platform/validation-model.md) | data | implemented | Validação em duas camadas (estrutural × schema) |
| [api-routes.md](platform/api-routes.md) | backend | implemented | Mapa das rotas `src/app/api/**`, runtime de servidor e CLI |
| [design-system.md](platform/design-system.md) | ux | implemented | Tokens CSS, tema (3 estados) e primitivas de componente |
| [design-system-bento.md](platform/design-system-bento.md) | ux | implemented | Bento verde (tokens `--ds-*`, paletas Bento/Clássico) por escopo de rota: Cursos e Mensagens |
| [deployment-and-infra.md](platform/deployment-and-infra.md) | devops | implemented | Supabase self-hosted, containers, env e deploy |

## Contracts (interfaces)

| Spec | Domínio | Status | Resumo |
| --- | --- | --- | --- |
| [canvas-api.md](contracts/canvas-api.md) | canvas | implemented | Endpoints Canvas usados, `include[]` e gotchas |
| [ai-adapter-contract.md](contracts/ai-adapter-contract.md) | ai | implemented | Contrato dos drivers de IA (openai/gemini/claude/zai/deepseek) |
| [quiz-schema.md](contracts/quiz-schema.md) | data | implemented | `quiz.schema.json` + mapeamento `toCanvasPayload` |
| [ui-preferences-schema.md](contracts/ui-preferences-schema.md) | data | implemented | Colunas de `ui_preferences`, Vault e RPCs de tokens/chaves |
| [supabase-schema.md](contracts/supabase-schema.md) | data | implemented | Tabelas, RLS, RPCs SECURITY DEFINER, Vault, publicação Realtime |

## Capabilities (funcionalidades)

| Spec | Domínio | Status | Resumo |
| --- | --- | --- | --- |
| [dashboard-shell.md](capabilities/dashboard-shell.md) | frontend | implemented | Sidebar, Topbar, tema, mobile e instalação PWA |
| [login-and-landing.md](capabilities/login-and-landing.md) | frontend | implemented | Tela de login × capa; `/sobre` como página institucional |
| [dashboard.md](capabilities/dashboard.md) | frontend | implemented | Home = painel de widgets (stats, tarefas, atalhos, calendário, pendências) |
| [course-browser.md](capabilities/course-browser.md) | canvas | implemented | Visão Professor: cursos de docente, favoritos, pendências, status |
| [course-roles.md](capabilities/course-roles.md) | canvas | implemented | Visão Professor/Aluno do Canvas Tools: switch no Topbar (dois papéis) ou selo cravado (um papel) |
| [student-course-overview.md](capabilities/student-course-overview.md) | canvas | implemented | `/courses` na visão Aluno: resumo, notas, mensagens, arquivos e painel por seção |
| [student-course-views.md](capabilities/student-course-views.md) | canvas | implemented | Cartões e mapa semanal dos cursos do aluno, selo Teórico/Lab e cor do workspace |
| [student-missed-assignments.md](capabilities/student-missed-assignments.md) | canvas | implemented | Marcar atividade vencida como não entregue (nota 0) e onde isso fica salvo |
| [pendencias.md](capabilities/pendencias.md) | canvas | implemented | Pendências: a corrigir (professor) e a fazer (aluno) |
| [course-workspace.md](capabilities/course-workspace.md) | canvas | implemented | Página do curso + `CourseWorkspaceTabs` (notas/atividades/mensagens/alunos/arquivos) |
| [course-grades.md](capabilities/course-grades.md) | canvas | implemented | Aba Notas (professor): consolidação da turma, análise individual e PDF |
| [atividades.md](capabilities/atividades.md) | canvas | implemented | Lista de atividades do curso → importar questões / corrigir rubrica |
| [student-grades.md](capabilities/student-grades.md) | canvas | implemented | Notas do aluno por curso (quizzes < 100 pts, seleção inteligente de 100 pts) |
| [quiz-import.md](capabilities/quiz-import.md) | canvas | implemented | Importação de questões num quiz via Canvas API |
| [rubric-grading.md](capabilities/rubric-grading.md) | canvas | implemented | Correção com rubrica (envia `rubric_assessment` estruturado) |
| [peer-review-distribution.md](capabilities/peer-review-distribution.md) | canvas | implemented | Distribui avaliação por pares só entre grupos diferentes, com carga equilibrada |
| [peer-review-grading.md](capabilities/peer-review-grading.md) | canvas | implemented | Consolida notas/comentários dos pares, penalidades e envio por aluno ao Canvas |
| [student-engagement.md](capabilities/student-engagement.md) | canvas | implemented | Tabela de alunos, gauges de situação, nível de risco e histórico |
| [ai-integrations.md](capabilities/ai-integrations.md) | ai | implemented | Integrações de IA multi-instância por driver + modelos selecionáveis |
| [questoes.md](capabilities/questoes.md) | ai | implemented | Gerador de questões (specs + JSON + download da skill) |
| [perfil.md](capabilities/perfil.md) | frontend | implemented | Abas do perfil (Geral/Plataformas/IA/Prompts/Atalhos/Preferências) |
| [prompt-customization.md](capabilities/prompt-customization.md) | ai | implemented | Overrides de prompt por capacidade (append/replace) |
| [github-connection.md](capabilities/github-connection.md) | frontend | implemented | Conexão GitHub (token no navegador; base p/ futuros recursos) |
| [google-connection.md](capabilities/google-connection.md) | frontend | implemented | Conexão Google (token no navegador; Drive sync removido) |
| [tasks.md](capabilities/tasks.md) | data | implemented | Tarefas (Kanban/Eisenhower/Tabela), projetos e export/import |
| [messages.md](capabilities/messages.md) | canvas | implemented | Mensagens do Canvas (inbox, resposta, IA) |
| [messages-inbox-tools.md](capabilities/messages-inbox-tools.md) | canvas | implemented | Busca, filtros, lida/não lida, lote, "Aguardando sua resposta" e contador |
| [messages-starred-archived.md](capabilities/messages-starred-archived.md) | canvas | implemented | Favoritar conversas, seções Favoritadas e Arquivadas, desarquivar sem marcar como lida |
| [messages-ai-assist.md](capabilities/messages-ai-assist.md) | canvas | implemented | Mensagem → tarefa, atividade citada, quem não entregou, modelos, rascunho, resumo e triagem por IA |
| [message-window.md](capabilities/message-window.md) | canvas | implemented | Abrir uma conversa em outra janela, liberando a principal |
| [workspaces.md](capabilities/workspaces.md) | data | implemented | Ambientes (workspaces) e escopo ativo |
| [course-notes.md](capabilities/course-notes.md) | data | implemented | Anotações Markdown por curso |
| [cli.md](capabilities/cli.md) | cli | implemented | CLI de importação de questões (token fixo do `.env`) |
| [administracao.md](capabilities/administracao.md) | frontend | implemented | Seção de admin: contas, bloqueio, papéis e sessões |
| [admin-email.md](capabilities/admin-email.md) | backend | implemented | Configuração SMTP e e-mail de teste |
| [account-email.md](capabilities/account-email.md) | frontend | implemented | Corrigir o e-mail da conta (link de confirmação ou Google) |
| [admin-mensagens.md](capabilities/admin-mensagens.md) | backend | implemented | Comunicados por e-mail: editor, envio e histórico |
| [tutorial-sobre.md](capabilities/tutorial-sobre.md) | frontend | implemented | Tutorial e página Sobre (conteúdo estático) |

## Decisions (ADRs)

Veja [decisions/README.md](decisions/README.md) — 31 ADRs cobrindo as decisões "intencionais,
não é bug" que antes viviam no `CLAUDE.md`.

## Agents (orquestração)

Veja [agents/README.md](agents/README.md) e [agents/_context-bundles.md](agents/_context-bundles.md).
