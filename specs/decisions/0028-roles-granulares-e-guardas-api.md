---
title: Roles granulares do Canvas, matriz de permissões e guardas de API
status: accepted
date: 2026-11-28
supersedes: []
superseded_by: []
---

# ADR-0028: Roles granulares do Canvas, matriz de permissões e guardas de API

## Contexto

O [ADR-0027](0027-sistema-de-roles-e-visao-ativa.md) introduziu a detecção de papéis no OAuth (`/users/self/enrollments`) e a alternância de visão **Professor vs. Aluno**, mas:
1. Colapsava os 5 papéis do Canvas em 2 visões (`DesignerEnrollment` entrava como `teacher` e `ObserverEnrollment` como `student`);
2. Mantinha o bloqueio apenas na UI (`TeacherOnlyGuard`), deixando os endpoints em `src/app/api/**` sem verificação explícita de papel no servidor;
3. Não trazia feature flag para rollout gradual nem popup proativo ao entrar sem conexão Canvas ativa.

## Decisão

1. **Feature flag de coexistência (`ROLES_ENABLED` / `NEXT_PUBLIC_ROLES_ENABLED`)**:
   - Quando `false` (default seguro durante rollout), os helpers de UI/papéis granulares preservam a visão legada (ADR-0027), enquanto `requireRole()` no servidor continua aplicando a matriz sobre o papel legado real (`metadata.roles`), nunca concedendo `teacher` a quem não é docente.
   - Quando `true`, entram em vigor os 5 papéis granulares, os guardas por curso e o popup de conexão Canvas.
2. **Módulo isolado `src/lib/roles/` com matriz única (`permissions.js`)**:
   - Os 5 papéis do Canvas (`teacher`, `ta`, `student`, `designer`, `observer`) possuem flags explícitas de permissão (`viewCourses`, `viewStudents`, `viewStudentAnalytics`, `viewGrades`, `viewMessages`, `viewQuizzes`, `editQuizzes`, `importQuestions`, `sendMessages`, `useMessageAI`, `useAI`), sem herança implícita.
   - `ta` (Tutor) recebe hoje as mesmas flags de `teacher` (placeholder preparável para customização futura).
   - `student` possui `useMessageAI: true` (apenas melhoria/correção de texto ao enviar mensagens, com prompt padrão `STUDENT_IMPROVE_SYSTEM_PROMPT` e override customizável em `/perfil?tab=prompts`), mantendo `useAI: false` para geração de questões, análise docente e sugestão automática de resposta.
   - `viewStudents: true` vale para **todos os 5 papéis** no Painel de Cursos, mas métricas/notas/engajamento docente (`viewStudentAnalytics`) ficam restritos a `teacher`/`ta` e o envio de mensagem individual a quem tem `sendMessages`.
   - `designer` e `observer` ficam restritos a `viewCourses: true` e `viewStudents: true` (demais flags `false`).
   - A mesma função `can(role, action)` / `canAny(roles, action)` é usada no cliente (`RoleGuard`) e no servidor (`requireRole`).
3. **Metadados incrementais em `integrations.metadata`**:
   - Mantém `roles` e `primary_role` (retrocompatibilidade com ADR-0027) e adiciona `granular_roles` (lista distinta ordenada) e `roles_by_course` (`{ [courseId]: role[] }`), derivados apenas de matrículas com `enrollment_state === 'active'`.
   - `src/proxy.js` permanece validando **somente** a sessão Supabase (`getUser()`), sem latência extra de Canvas.
4. **Guardas de back-end (`requireRole`) e auditoria**:
   - Todas as rotas de negócio em `/api/canvas/**` e `/api/ai/**` validam o papel real do usuário no servidor antes de chamar Canvas/IA, retornando `403 FORBIDDEN_ROLE` e registrando log estruturado de auditoria (`[roles:audit]`) quando a ação não é permitida.
   - `GET /api/canvas/courses/[courseId]/students` permite leitura para todos os papéis (`viewStudents`), fazendo fallback sem `include[]=enrollments,email` se o Canvas recusar com 403 e ocultando notas/métricas para não-docentes.
5. **Popup proativo e seletor condicional**:
   - Com `ROLES_ENABLED=true`, usuários sem Canvas conectado ou com `tokenInvalid` veem `CanvasConnectionPopup` (dispensável por sessão via `sessionStorage`, bloqueando recursos Canvas enquanto desconectado).
   - `ViewRoleSwitcher` só existe **na visão do curso** (`/courses/[courseId]`): com `> 1` papel naquele curso exibe os papéis como opções (ícone + nome); com 1 papel, exibe o selo com o ícone do papel (Aluno = capelo, Professor = quadro etc.). Fora de um curso não aparece (atualização 2026-12-08; ver [course-roles.md](../capabilities/course-roles.md)).

## Consequências

- O fluxo de Professor (`cursos → quizzes → importar`) permanece intocado quando `ROLES_ENABLED=false` e integralmente permitido quando `ROLES_ENABLED=true`.
- Alunos, Designers e Observadores não conseguem chamar endpoints de importação ou geração IA docente mesmo burlando o front-end.
- Em caso de falha/offline do Canvas, `mergeRolesMetadata` preserva os últimos papéis conhecidos e sinaliza `rolesStale: true` em `/api/canvas/status`.

> **Atualização 2026-12-08 — endurecimento do guard (revisão da branch).**
> - Curso ausente do mapa `roles_by_course` dispara uma revalidação (máx. 1/min) antes do 403, para matrículas recentes.
> - Falha na revalidação de papéis é cacheada (cache negativo, 5 min) em `cachedCanvasRead` via `errorTtlMs`.
> - Com `ROLES_ENABLED` desligada, o servidor não concede mais `teacher` a todos: usa o papel legado real (`metadata.roles`) e aplica a mesma matriz. `ROLES_ENABLED` (runtime) e `NEXT_PUBLIC_ROLES_ENABLED` (build) devem ser mantidas iguais.
> - `GET /students` para não-docentes devolve só o mínimo (id, nomes, avatar, matrículas de aluno sem ids/papéis).
> - O cache do servidor guarda o JSON serializado e tem teto de memória (64 MB no total, 8 MB por entrada).
> - Migrations 12 e 15 são independentes de ordem (ambas garantem a coluna `active_view_mode` e o CHECK com 5 papéis); a 13 renomeia nomes duplicados antes de criar o índice único; o refresh do token relê o `metadata` antes de gravar para não apagar papéis.
> **Atualização 2026-12-08 (2) — segunda rodada da revisão.**
> - `metadata` da integração sem corrida: `upsert_integration_tokens` mescla (`||`) em vez de substituir e `merge_integration_metadata` atualiza só as chaves de papéis num único UPDATE (migration `18_integrations_merge_metadata.sql`; **aplicar antes do deploy**). Sem ela o guard só registra o erro e revalida de novo depois.
> - `POST /students/[userId]/message` exige `teacher`/`ta` (igual ao envio em massa).
> - `GET /api/dashboard/summary?role=teacher` só vale com papel docente validado no servidor; senão vira `student`.
> - `listUserCoursesDetailed` usa o fallback por papel também quando um curso fica sem papel reconhecido.
> - Restaurar workspace valida o nome; violação do índice único (23505) vira mensagem amigável.
> - Guard: se a revalidação do request já falhou, não tenta a de "curso ausente".
>
> **Atualização 2026-12-09 — revisão do PR #4.**
> - `guard.js`: `allowGlobalFallback: false` sempre que `courseId` é informado; `persistRolesMetadata` roda dentro do `cachedCanvasRead` (1 RPC por single-flight); `legacyRoles` retorna `[]` (fail-closed) quando `metadata.roles` está vazio.
> - Páginas Server Component docentes (`grade`, `peer-grading`, `peer-reviews`, `import`, `questoes`) validam `requireRole` no servidor antes de chamar Canvas/IA.
> - `observer` e `designer` (Q-024): embora ainda mapeados por `toLegacyViewRole` para a visão binária legada, a UI já oculta ações negadas pelo servidor (`viewGrades`, `sendMessages`, `useMessageAI`).

