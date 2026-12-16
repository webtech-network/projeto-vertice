---
title: Notas do aluno por curso (meta 100 pontos)
status: implemented
domain: canvas
updated: 2026-12-09
---

# Notas do aluno por curso

> Aba **Notas** (`key: 'notas-aluno'`) dentro do workspace do curso (`CourseWorkspaceTabs`),
> exibida automaticamente ao abrir um curso na **Visão Aluno**, onde o estudante acompanha suas
> notas, considerando quizzes `< 100` pontos, com seleção inteligente automática para fechar
> 100 pontos e edição interativa das atividades consideradas.

## Comportamento

- **Visibilidade e aba padrão**: a aba `Notas` (`notas-aluno`) aparece em `CourseWorkspaceTabs`
  quando o usuário atua como aluno no curso (`role === 'student'` ou `isStudentView`) e tem
  permissão `viewGrades`. Sem `?tab=` explícito, ela é a aba padrão ao abrir um curso como aluno.
  A rota legada `/notas` redireciona para `/courses`.
- **Fonte de dados**: busca atividades + submissão própria via
  `GET /api/canvas/courses/[courseId]/student-grades` (`listAssignments(..., { include: ['submission'] })`).
- **Exclusão parcial de quizzes**: atividades com `quiz_id`, `is_quiz_assignment` ou
  `submission_types.includes('online_quiz')` são desconsideradas **apenas quando valem 100 ou
  mais pontos** (`points_possible >= 100`); quizzes com pontuação `< 100` contabilizam
  normalmente entre as atividades elegíveis (exibindo badge `Quiz`). Quizzes `>= 100` ficam
  em uma seção colapsada informativa ("Quizzes desconsiderados").
- **Seleção inteligente (100 pontos)** (`selectSmart100Points` em `src/lib/studentGrades.js`):
  - Considera apenas atividades elegíveis (não-quiz ou quiz `< 100 pts`, `published !== false`, `points_possible > 0`).
  - Quando a soma total das elegíveis não omitidas é `<= 100`, seleciona todas as não omitidas (só recorrendo a `omit_from_final_grade: true` se não houver nenhuma atividade válida).
  - Quando a soma total é `> 100`, usa Programação Dinâmica em centésimos inteiros sobre as não omitidas para escolher o
    subconjunto cuja soma de `points_possible` fecha exatamente `100` pontos (ou o mais próximo
    `<= 100` se não houver soma exata), priorizando atividades que já possuem nota/submissão.
  - Atividades dispensadas (`submission.excused === true`) são excluídas dos cálculos de pontos obtidos, pontos em aberto e simulação.
- **Edição interativa e simulação**:
  - Por curso, o aluno pode marcar/desmarcar qualquer atividade elegível, restaurar a seleção
    inteligente de 100 pontos, selecionar todas ou limpar, filtrar por status e simular notas
    tanto em atividades pendentes quanto sobrescrever atividades já corrigidas.
  - Os KPIs atualizam em tempo real: nota obtida, soma dos pontos selecionados (meta `100 pts`),
    aproveitamento atual e nota máxima possível.

## Arquivos-chave

- [CourseWorkspaceTabs.jsx](src/components/CourseWorkspaceTabs.jsx) ·
  [StudentCourseGradesPanel.jsx](src/components/StudentCourseGradesPanel.jsx) ·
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
