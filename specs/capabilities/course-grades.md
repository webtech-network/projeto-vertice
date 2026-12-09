---
title: Aba Notas do curso (consolidação de notas)
status: approved
domain: canvas
updated: 2026-12-09
---

# Aba Notas do curso

> Aba **Notas** do [workspace do curso](course-workspace.md) com **visões por papel**: o
> **professor/tutor** vê a consolidação da turma (painel, tabela por aluno, mapa por atividade,
> análise individual); o **aluno** vê a consolidação das **suas** notas. Ambos podem **gerar um
> PDF** com marcadores e índice. Origem: protótipo `consolidacao-notas.html` (curso DIW).

## Comportamento

- **Papel** é decidido **no servidor** (`GET /courses/:id/enrollments?user_id=self`): `teacher`
  (Teacher/Ta, com precedência) → visão da turma; `student` → visão do aluno; qualquer outro
  (observer/designer) → aviso "sem visão de notas para o seu papel". O cliente nunca escolhe o papel.
- Dados em **uma rota** (`GET /api/canvas/courses/[courseId]/grades`), lazy como as demais abas,
  faixa `volatile` do cache ([ADR-0015](../decisions/0015-cache-local-tanstack-query.md)).
  A rota **só devolve o que o papel pode ver**: o aluno recebe só as próprias notas (nunca as da
  turma, nem média da turma).
- **Escopo das atividades** ([ADR-0027](../decisions/0027-escopo-notas-sis-e-aprovacao.md)):
  publicadas, `points_possible > 0` e fora de `omit_from_final_grade`; se alguma estiver marcada
  para o SIS (`post_to_sis`), entram **só as marcadas** (`scope: 'sis'`), senão todas (`scope: 'all'`).
  A UI informa qual regra valeu.
- **Pendente** = atividade ainda sem nota lançada para ninguém (professor) / sem nota e sem
  prazo vencido (aluno). Pendentes não entram no total; contam para o "máximo possível".
  Dispensado (`excused`) conta como sem nota.
- **Grupos** = grupos de atividades do Canvas (cores por posição, paleta `--chart-1..8`). Pontos,
  não pesos do Canvas. **Aprovação** = 60 % do total de pontos (`APROV_PCT`).
- **Situação**: `good` já atingiu 60 %; `warn` ainda alcança com os pendentes; `crit` não alcança.
  Sempre ícone + texto, nunca só cor.

### Professor

Barra de topo: botão **Gerar PDF**. Painel "Distribuição dos pontos" (por grupo, pendentes
hachurados) e KPIs (média, mediana, contagem por situação). Opção "Calcular estatísticas só com
alunos ativos" (padrão ligado; **inativo** = matrícula `inactive` no Canvas **ou** nota > 0 em
menos da metade das atividades lançadas). Sub-abas:

1. **Alunos** — tabela ordenável: composição empilhada com marca de 60 %, pontos por grupo, total,
   máximo possível, situação, nº sem nota; clicar abre a análise do aluno.
2. **Atividades** — mapa de calor aluno × atividade (% da nota máxima; sem nota = hachurado) e
   média da turma por atividade (valor, média em pontos, %, marca de 60 %).
3. **Análise do aluno** — seletor de aluno; total, falta para 60, máximo, posição; barras
   aluno × turma por grupo e por atividade.

*Fora de escopo (específico do protótipo DIW):* "Provas por questão" (aproveitamento por
questão/tema vem de banco de questões e ajuste manual, sem equivalente genérico na API).

### Aluno

Total, situação, quanto falta para 60 %, máximo possível; barras por grupo e tabela por
atividade (nota/valor, %, prazo, "sem nota"). Mesmo botão **Gerar PDF** (resumo + grupos +
atividades).

### PDF

`jsPDF` carregado **sob demanda** (`import()` no clique; não pesa no bundle da aba). A4 paisagem,
marcadores (outline) + índice clicável na página 2 + rodapé "Página x de y". Professor: resumo,
1 Notas por aluno, 2 Atividades (mapa e médias), 3 Análise individual de cada aluno. Aluno: resumo,
grupos, atividades. Texto passa por `clean()` (fonte Helvetica padrão do PDF não tem todos os glifos).

## Arquivos-chave

- [grades/route.js](src/app/api/canvas/courses/[courseId]/grades/route.js) ·
  [consolidate.js](src/lib/grades/consolidate.js) (funções puras: totais, situação, estatísticas) ·
  [gradesPdf.js](src/lib/grades/gradesPdf.js) ·
  [CourseGrades.jsx](src/components/CourseGrades.jsx) ·
  `GradesTeacherView.jsx` · `GradesStudentView.jsx` · `GradesParts.jsx`.
- `canvasClient.js`: `getMyCourseRole`, `listAssignmentGroups`, `listCourseSubmissions`.

## Contratos

- [canvas-api.md](../contracts/canvas-api.md) — `students/submissions`, `assignment_groups`, `enrollments`.

## Dependências

- [course-workspace.md](course-workspace.md) · [student-engagement.md](student-engagement.md)
