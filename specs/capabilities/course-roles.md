---
title: Visão do Canvas Tools (Professor × Aluno)
status: implemented
domain: canvas
updated: 2026-12-16
---

# Visão do Canvas Tools (Professor × Aluno)

> Uma visão por conta, trocada no Topbar, decide como o Canvas Tools (`/courses` e as páginas de
> curso) aparece. Substitui o "papel só dentro do curso" de 2026-12-08
> ([ADR-0034](../decisions/0034-visao-global-do-canvas-tools.md)).

## Comportamento

- **Duas visões**: Professor (`teacher`, `ta`, `designer`) e Aluno (`student`; `observer` conta
  como aluno no papel, mas fica fora da tela de aluno até a Q-005), derivadas das matrículas do
  Canvas (`status.roles` e `status.rolesByCourse`).
- **Um papel só = cravado**: só aluno entra direto na visão Aluno; só professor, na visão
  Professor. O Topbar mostra um **selo** (ícone + nome), sem alternar.
- **Os dois papéis = switch**: o Topbar mostra `Professor | Aluno` (`ViewRoleSwitcher`). A
  escolha vale para a conta inteira, fica em `localStorage` (`vertice:active-view-role`) e em
  `ui_preferences.active_view_mode`.
- **Onde aparece**: o **selo** (um papel só) aparece apenas em `/courses/**` e `/mensagens`. O
  **switch** (dois papéis) aparece ali e também no Dashboard (`/`) e no Calendário (`/calendario`),
  cujos dados seguem a visão. Tarefas e Perfil não mostram nenhum dos dois.
- **Dentro de um curso** (`resolveCourseView`): a visão é a do papel naquele curso e o Topbar
  mostra o selo dele, mesmo que o switch global aponte para a outra. Ninguém é professor e aluno
  no mesmo curso; se o Canvas trouxesse os dois, o curso seguiria o switch global.
- **Sem status do Canvas** (falha/ainda carregando): menor privilégio (Aluno), sem switch nem selo.
- **Modo granular** (`NEXT_PUBLIC_ROLES_ENABLED=true`, ADR-0028) segue por curso, como antes.
- O antigo filtro "Papel" de `/courses` foi removido: a visão já decide quais cursos aparecem
  ([course-browser.md](course-browser.md), [student-course-overview.md](student-course-overview.md)).

## Arquivos-chave

- [ViewRoleSwitcher.jsx](src/components/ViewRoleSwitcher.jsx) ·
  [ViewRoleProvider.jsx](src/components/ViewRoleProvider.jsx) (`useRole(courseId)`) ·
  `src/lib/courseRoles.js` (`resolveViewRole`, `resolveCourseView`, `viewsForRoles`).

## Decisões

- [ADR-0034](../decisions/0034-visao-global-do-canvas-tools.md); histórico em
  [ADR-0027](../decisions/0027-sistema-de-roles-e-visao-ativa.md) e
  [ADR-0028](../decisions/0028-roles-granulares-e-guardas-api.md).

## Dependências

- [course-workspace.md](course-workspace.md) · [course-browser.md](course-browser.md) ·
  [student-course-overview.md](student-course-overview.md)
