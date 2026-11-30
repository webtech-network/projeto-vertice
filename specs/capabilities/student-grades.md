---
title: Notas do aluno por curso (100 pontos, sem quizzes)
status: implemented
domain: canvas
updated: 2026-11-29
---

# Notas do aluno por curso

> Aba lateral **Notas** (`/notas`) exclusiva para a **Visão Aluno**, onde o estudante acompanha
> suas notas por curso, desconsiderando quizzes, com seleção inteligente automática para fechar
> 100 pontos e edição interativa das atividades consideradas.

## Comportamento

- **Visibilidade**: o item `Notas` aparece na `Sidebar` apenas quando `viewRole === 'student'` e
  o Canvas está conectado (`requiresCanvas: true`, `requiredAction: 'viewGrades'`).
- **Escopo de cursos**: `/notas` lista os cursos em que o usuário possui matrícula de
  aluno (`user_roles.includes('student')`) e oculta automaticamente cursos vazios (sem
  atividades elegíveis após o carregamento), buscando atividades + submissão própria via
  `GET /api/canvas/courses/[courseId]/student-grades` (`listAssignments(..., { include: ['submission'] })`).
- **Exclusão parcial de quizzes**: atividades com `quiz_id`, `is_quiz_assignment` ou
  `submission_types.includes('online_quiz')` são desconsideradas **apenas quando valem 100 ou
  mais pontos** (`points_possible >= 100`); quizzes com pontuação `< 100` contabilizam
  normalmente entre as atividades elegíveis (exibindo badge `Quiz`). Quizzes `>= 100` ficam
  em uma seção colapsada informativa ("Quizzes desconsiderados").
- **Seleção inteligente (100 pontos)** (`selectSmart100Points` em `src/lib/studentGrades.js`):
  - Considera apenas atividades elegíveis (não-quiz ou quiz `< 100 pts`, `published !== false`, `points_possible > 0`).
  - Quando a soma total das elegíveis é `<= 100`, seleciona todas.
  - Quando a soma total é `> 100`, usa Programação Dinâmica em centésimos inteiros para escolher o
    subconjunto cuja soma de `points_possible` fecha exatamente `100` pontos (ou o mais próximo
    `<= 100` se não houver soma exata), priorizando atividades não omitidas (`!omit_from_final_grade`)
    e que já possuem nota/submissão.
- **Edição interativa e simulação**:
  - Por curso, o aluno pode marcar/desmarcar qualquer atividade elegível, restaurar a seleção
    inteligente de 100 pontos, selecionar todas ou limpar, filtrar por status e simular notas
    tanto em atividades pendentes quanto sobrescrever atividades já corrigidas.
  - Os KPIs atualizam em tempo real: nota obtida, soma dos pontos selecionados (meta `100 pts`),
    aproveitamento atual e nota máxima possível.

## Arquivos-chave

- [src/app/(dashboard)/notas/page.jsx](src/app/(dashboard)/notas/page.jsx) ·
  [StudentGradesBoard.jsx](src/components/StudentGradesBoard.jsx) ·
  [studentGrades.js](src/lib/studentGrades.js) ·
  [studentGradePreferences.js](src/lib/studentGradePreferences.js) ·
  [student-grades/route.js](src/app/api/canvas/courses/[courseId]/student-grades/route.js).

## Dados e persistência

- Seleção customizada por curso salva em `localStorage` (`vertice:student-grade-selections`) com
  write-through para `ui_preferences.student_grade_selections` (`jsonb`).
- Consultas do Canvas cacheadas no TanStack Query / IndexedDB na chave
  `['canvas', 'courses', courseId, 'student-grades']`.

## Dependências

- [dashboard-shell.md](dashboard-shell.md) · [canvas-api.md](../contracts/canvas-api.md) ·
  [supabase-schema.md](../contracts/supabase-schema.md) · [data-storage.md](../platform/data-storage.md)
