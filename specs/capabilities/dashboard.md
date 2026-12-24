---
title: Dashboard (painel de widgets)
status: implemented
domain: frontend
updated: 2026-11-28
---

# Dashboard (painel de widgets)

> A home `/` é um painel-resumo do dia a dia (professor e aluno), alimentado por agregados do Canvas
> com **stale-while-revalidate** e por tarefas/atalhos próprios (Postgres).

## Comportamento

- `(dashboard)/page.jsx` (Server Component, `getSupabaseUser`) → `<DashboardPanel />`.
- `DashboardPanel.jsx` pinta **instantaneamente** do cache IndexedDB (marcado `stale`) e, em
  paralelo, busca `GET /api/dashboard/summary` (fresh), atualizando UI e cache ao resolver.
  Sem cache (primeira visita) → loading.
- Widgets: `DashboardStats` (disciplinas ativas, alunos, mensagens pendentes, correções
  pendentes), `DashboardDoingTasks` + `DashboardShortcuts`, `DueDateCalendar` +
  `CalendarDaySummary` (lado a lado), `RecentDeadlines`, `PendingGradingList` (a corrigir) e
  `PendingTodoList` (a fazer) — ver [pendencias.md](pendencias.md).
- **Widgets do topo** (`DashboardOverview`): se as atividades do Canvas não carregam
  (`errors` com `assignments`), tarefas, avaliações, correções e notas mostram "indisponível", nunca
  "nenhum item". Widget desligado em "Personalizar" não deixa buraco: os que restam ocupam a linha.
  O resumo de cada aviso traz só o texto visível (sem endereços de links nem imagens).
  "Últimas notas" abre a aba Notas do curso; sem cursos favoritos, as correções pendentes
  usam os cursos em andamento, com o nome da disciplina.
- **Calendário por visão e prioridades**:
  - Exibe tarefas ativas do Kanban com `dueDate` (excluindo `DONE`, respeitando o workspace ativo)
    para ambos os papéis, somadas às atividades publicadas do Canvas com `due_at`: para
    **Professor**, as atividades que postou para entrega; para **Aluno**, as atividades para entrega.
  - Cada dia exibe bolinhas coloridas pela prioridade da tarefa (Eisenhower: `urgent && important`
    = alta, um dos dois = média, nenhum = baixa) ou pela pontuação no Canvas (padrão configurável
    no próprio calendário: `≤ 2 pts` = baixa/verde, `> 2 e < 8 pts` = média/âmbar, `≥ 8 pts` =
    alta/vermelha). Quizzes de `100` pontos (convertidos depois) são tratados como média com
    badge `Quiz`.
  - Clicar em um dia exibe o `CalendarDaySummary` ao lado do calendário; `RecentDeadlines`
    ("Atividades recentes") fica na linha inferior ao lado das pendências.
- **Separação por visão ativa** ([ADR-0027](../decisions/0027-sistema-de-roles-e-visao-ativa.md)):
  na Visão Professor exibe "Alunos ao todo", "Pendências a corrigir" e `PendingGradingList`;
  na Visão Aluno exibe "Pendências a fazer" e `PendingTodoList`, e `RecentDeadlines` abre a
  entrega no Canvas em vez da tela de correção docente.
- Em "Atividades recentes"/"Correções pendentes" (Visão Professor), clicar numa linha abre a
  correção **dentro do Vértice**; o ícone externo abre a mesma atividade no SpeedGrader do Canvas.

## Arquivos-chave

- [page.jsx](src/app/(dashboard)/page.jsx) · [DashboardPanel.jsx](src/components/DashboardPanel.jsx) ·
  `DashboardStats.jsx`, `DueDateCalendar.jsx`, `RecentDeadlines.jsx`, `DashboardDoingTasks.jsx`,
  `DashboardShortcuts.jsx`, `PendingGradingList.jsx` · [dashboardCache.js](src/lib/dashboardCache.js) ·
  `src/app/api/dashboard/summary/route.js`.

## Dados e persistência

- Cache IndexedDB nas chaves `dashboard:courses`, `dashboard:messages`, `dashboard:assignments`
  (agregados do Canvas). Fonte fresh: `/api/dashboard/summary`.

## Decisões

- Home virou painel; pitch/features → `/sobre`: [ADR-0010](../decisions/0010-home-painel-sobre.md).

## Dependências

- [pendencias.md](pendencias.md) · [dashboard-shell.md](dashboard-shell.md) · [tasks.md](tasks.md) · [rubric-grading.md](rubric-grading.md) ·
  [course-browser.md](course-browser.md)
