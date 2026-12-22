---
title: Navegador de cursos
status: implemented
domain: canvas
updated: 2026-12-16
---

# Navegador de cursos

> `/courses` na **visão Professor**: lista os cursos em que a pessoa é professora, tutora ou
> designer, com favoritos, status e pendências, e expande inline a visão integrada do curso
> ([course-workspace.md](course-workspace.md)). Na **visão Aluno**, `/courses` mostra
> [student-course-overview.md](student-course-overview.md).

## Comportamento

- **Visão decide a lista** ([course-roles.md](course-roles.md)): `CourseBrowser.jsx` renderiza a
  tabela só com cursos de docente (`teacher`/`ta`/`designer` em `user_roles`) ou, na visão Aluno,
  o `StudentCourseOverview`. Não há mais filtro "Papel".
- `courses/page.jsx` (Server) → `CourseBrowser.jsx`. Default mostra **só favoritos**
  (`is_favorite`, via `include[]=favorites` em `listCourses`); cai para "Todos" apenas quando
  a conta não tem nenhum favorito — default de produto intencional.
- Tabela: **Pendências** (`needs_grading_count` do próprio Canvas, via
  `include[]=needs_grading_count`) e `StatusIcon` derivado de `workflow_state`
  (`available`→publicado, `unpublished`, `completed`).
- Cada linha **não é um link**: a célula de ações tem botão explícito (e a expansão inline do
  `CourseWorkspaceTabs`) — mais ações por curso virão na mesma célula.
- Coluna "Meu papel" (após a estrela): ícone **por papel** no curso (`user_role` de
  `listUserCourses`) — Professor `Presentation`, Tutor/assistente (`ta`) `UserCog`, Designer
  `Palette`, Aluno `GraduationCap`, Observador `Eye`; `title`/`aria-label` com o nome. Se o
  usuário tem mais de um papel no curso, o ícone é o do papel principal (prioridade
  professor > tutor > designer > aluno > observador) e o `title` lista todos (`user_roles`).
- **Nome do curso**: antes do nome, uma **bolinha por workspace** do curso (cor do workspace;
  `title` = nome; vem de `getWorkspaceIdsForResource('course', id)`, Base não conta). Curso sem
  workspace reserva o espaço (invisível) para o nome alinhar com o cabeçalho "Curso".
- **Contadores clicáveis** ([ADR-0023](../decisions/0023-ordem-cronologica-no-curso.md)):
  pendências (a corrigir / a fazer) abrem o curso na aba **Atividades** já na entrega mais próxima;
  o contador de **mensagens** abre a aba **Mensagens** na última conversa
  ([course-workspace.md](course-workspace.md)). Hover: o número cresce levemente e fica laranja.
- Barra de controles: busca, grupo favoritos/todos e grupo de status, numa linha.
- Falha na busca de um papel (`listUserCourses` engolia o erro) vira aviso "não foi possível
  carregar cursos como <papel>" (`role_errors` na resposta).
- Coluna **Pendências** (a corrigir / a fazer): ver [pendencias.md](pendencias.md).
- **Legenda de ícones** sob a tabela: sempre numa linha só (`.icon-legend-single-line`); se não
  couber, rola de lado.
- Favoritar/desfavoritar via `addCourseFavorite`/`removeCourseFavorite`.

## Arquivos-chave

- [courses/page.jsx](src/app/(dashboard)/courses/page.jsx) · [CourseBrowser.jsx](src/components/CourseBrowser.jsx) ·
  [StudentCourseOverview.jsx](src/components/StudentCourseOverview.jsx) · [StatusIcon.jsx](src/components/StatusIcon.jsx).

## Contratos

- [canvas-api.md](../contracts/canvas-api.md) — `listCourses`, `addCourseFavorite`, `removeCourseFavorite`.

## Invariantes e gotchas

- Não reverter para `<Link>` envolvendo o `<tr>` inteiro (padrão substituído de propósito).
- `total_students` (include) alimenta o tile de alunos do dashboard.

## Decisões

- Default favoritos: [ADR-0002](../decisions/0002-favoritos-default.md). Linha não é link:
  [ADR-0003](../decisions/0003-botao-ver-atividades.md).

## Dependências

- [course-workspace.md](course-workspace.md) · [dashboard.md](dashboard.md) · [pendencias.md](pendencias.md) ·
  [canvas-api.md](../contracts/canvas-api.md)
