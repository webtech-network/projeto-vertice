---
title: Sistema de roles e visão ativa (Professor vs. Aluno)
status: superseded
date: 2026-11-28
supersedes: []
superseded_by: [0034]
---

# ADR-0027: Sistema de roles e visão ativa (Professor vs. Aluno)

## Contexto

O Vértice nasceu focado em professores, mas passou a atender também alunos ([ADR-0022](0022-pendencias-do-aluno-todo-canvas.md)). Um mesmo usuário no Canvas pode ter matrículas de professor (`TeacherEnrollment`, `TaEnrollment`, `DesignerEnrollment`) em alguns cursos e de aluno (`StudentEnrollment`, `ObserverEnrollment`) em outros — ou apenas um dos papéis. Exibir widgets e ações docentes para alunos (e vice-versa) polui a interface e confunde os fluxos.

## Decisão

1. **Detecção no OAuth e revalidação**: o payload de troca de token do Canvas (`/login/oauth2/token`) não traz os papéis do usuário. No callback OAuth (`/oauth2/callback`), o servidor consulta `GET /api/v1/users/self/enrollments?state[]=active` (*best-effort*, em paralelo com `getSelf`) e deriva os papéis de aplicativo (`teacher` e/ou `student`), gravando `roles` e `primary_role` em `integrations.metadata`.
2. **Separação entre papéis possuídos e visão ativa**:
   - `availableRoles` (lido de `integrations.metadata.roles` via `/api/canvas/status`) define o que o usuário **pode** acessar.
   - `activeViewMode` (`'teacher' | 'student'`) define **qual visão está ativa** na UI, persistida em `localStorage` (`vertice:active-view-role`) e sincronizada em `ui_preferences.active_view_mode`.
3. **Alternância individual**: quem possui papel `teacher` pode alternar livremente entre **Professor** e **Aluno** pelo `ViewRoleSwitcher` no Topbar (útil para quem tem ambos os papéis ou quer pré-visualizar como aluno). Quem possui exclusivamente `student` no Canvas permanece na visão `student`.

> **Substituído em 2026-12-16 pelo [ADR-0034](0034-visao-global-do-canvas-tools.md)**: visão
> única por conta no Topbar, sem pré-visualização como aluno para quem é só professor. O texto
> abaixo fica como histórico.

> **Atualização 2026-12-08 — o papel vale só na visão do curso.** O `ViewRoleSwitcher` passa a
> aparecer **apenas** em `/courses/[courseId]` (nada no Dashboard, Tarefas, Mensagens ou Perfil),
> conforme o Product Brief 1.0 (RF-019): o papel decide a visão **ao clicar em um curso**. O
> Dashboard será refeito como painel de widgets, e então a pessoa poderá escolher widgets conforme
> o papel que tem nos cursos; essa parte ainda não existe e o dashboard atual fica fora desta
> decisão. Ver [course-roles.md](../capabilities/course-roles.md).

## Alternativas consideradas

- **Duas rotas/portais separados (`/aluno/*` e `/professor/*`)**: duplicaria páginas, layouts e cache; a troca por contexto (`ViewRoleProvider`) reaproveita as mesmas rotas e isola o cache do Dashboard por chave (`dashboardSummary(viewRole)`).
- **Detectar apenas em `/api/canvas/courses`**: atrasaria o conhecimento do papel até abrir `/courses` e exigiria N chamadas por papel mesmo quando o usuário só usa o Dashboard.

## Consequências

- Contas conectadas antes desta mudança, sem `metadata.roles`/`roles_checked_at`, são tratadas como "papéis desatualizados": o próximo `/api/canvas/status` reconsulta as matrículas (no máximo 1 tentativa por hora).
- **Papéis não regridem em silêncio**: se a consulta de matrículas falha no OAuth, o `metadata` existente é preservado (merge), nunca sobrescrito por `roles: []`. `roles_checked_at` registra a última leitura bem-sucedida.
- **Papéis se atualizam sem novo login**: `/api/canvas/status` valida o token (`/users/self`, cache de 5 min; 401/403 => `connected: false, tokenInvalid: true`) e reconsulta as matrículas quando `roles_checked_at` passa de 24 h. O caminho comum continua leve (só lê `metadata`); as chamadas ao Canvas ficam em cache curto no servidor.
- **Visão neutra até carregar**: `ViewRoleProvider` expõe `rolesLoaded` (preferência local lida + status resolvido). Antes disso `isTeacherView` e `isStudentView` são ambos `false`; `TeacherOnlyGuard`, a aba Alunos e o Dashboard não montam conteúdo docente nem disparam consultas. `rolesLoaded` **não** espera o sync remoto de `ui_preferences`; esse sync só refina a preferência depois e nunca sobrescreve uma troca de visão feita pelo usuário antes de terminar.
- **Falha do status => menor privilégio**: se `/api/canvas/status` falhar, a visão é `student` e sem alternância (`resolveViewRole` em `src/lib/courseRoles.js`), para nunca liberar UI docente por engano.
- **Rotas docentes protegidas** na UI por `TeacherOnlyGuard`: `/grade`, `/peer-reviews`, `/peer-grading`, `/import` (Questões da atividade) e `/questoes`; a aba Alunos de `CourseWorkspaceTabs` (`/courses/[id]/alunos` só redireciona para ela) some e não carrega dados em visão Aluno ou antes de `rolesLoaded`. O guard é de **UI**: a autorização real continua sendo a do próprio Canvas.
- **Cache do servidor**: `cachedCanvasRead` devolve cópia por chamador; o callback OAuth e o disconnect invalidam o cache do usuário (inclusive leituras em voo).
- **Rotas**: `dashboard/summary` anexa handler às promises de to-do/missing antes do `await` (sem unhandled rejection); `/api/canvas/messages` devolve `truncated` (pelo `Link rel=next` do Canvas, via `meta.hasMore`) quando a inbox passa do teto de 300 conversas, e a UI avisa.
