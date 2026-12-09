---
title: Aba Notas do curso (consolidação de notas)
status: implemented
domain: canvas
updated: 2026-12-09
---

# Aba Notas do curso

> Aba **Notas** (`key: 'consolidacao'`) do [workspace do curso](course-workspace.md) para
> **professores/tutores**, exibindo a consolidação da turma (painel, tabela por aluno, mapa por
> atividade, análise individual) com exportação em **PDF** (marcadores e índice). Para **alunos**,
> o workspace mantém a aba **Notas** (`notas-aluno`, [student-grades.md](student-grades.md)) com
> meta de 100 pontos e simulação, e nela a sub-aba **Consolidação e PDF** (mesma rota/cálculo,
> só as próprias notas: situação, falta para 60 %, grupos, atividades e PDF). Origem: protótipo `consolidacao-notas.html` (curso DIW).

## Comportamento

- **Papel e autorização** são decididos **no servidor** (`requireRole` com `action: 'viewGrades'`
  e validação de `courseId` numérico): com `ROLES_ENABLED=true`, usa os papéis **ativos** já
  resolvidos por `requireRole` (`teacher`/`ta` → visão da turma; `student` → apenas próprias notas;
  qualquer outro → `403` ou `role: 'other'`), sem nova consulta ao Canvas nem risco de promoção por
  matrícula inativa/encerrada. No modo legado (`ROLES_ENABLED=false`), consulta
  `GET /courses/:id/enrollments?user_id=self&state[]=active`. O cliente nunca escolhe o papel. Na UI
  do curso (`CourseWorkspaceTabs`), `consolidacao` é exibida apenas para `teacher`/`ta`; alunos
  continuam usando `notas-aluno` ([student-grades.md](student-grades.md)).
- **Atalho a partir da aba Alunos**: em `StudentReport.jsx` (coluna Ações) e no cabeçalho de
  `StudentEngagementDashboard.jsx`, o professor/tutor pode clicar em **Ver notas** para abrir
  diretamente esta aba na sub-aba **Análise do aluno** com o aluno clicado pré-selecionado.
- Dados em **uma rota** (`GET /api/canvas/courses/[courseId]/grades`), lazy como as demais abas,
  com cache no servidor (`cachedCanvasRead`) e faixa `volatile` no cliente
  ([ADR-0015](../decisions/0015-cache-local-tanstack-query.md)).
  A rota **só devolve o que o papel pode ver**: o aluno recebe só as próprias notas (nunca as da
  turma, nem média da turma).
- **Escopo das atividades** ([ADR-0029](../decisions/0029-escopo-notas-sis-e-aprovacao.md)):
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
hachurados) e KPIs (média, mediana, contagem por situação). Opção "Estatísticas só com
alunos ativos" (padrão ligado; **inativo** = matrícula `inactive` no Canvas **ou** nota > 0 em
menos da metade das atividades lançadas).

**Uma única barra de filtros vale para a aba inteira** (distribuição, KPIs, destaques, tabela, mapa,
médias, análise e PDF) e uma linha "Exibindo X de Y alunos" informa o escopo. O filtro de **grupo**
recorta a consolidação (`scopeToGroup`): totais, máximo, corte de 60 % e situação passam a ser do
grupo; "ativo" continua sendo do aluno no curso. Busca, situação e "sem nota" recortam a lista
(`filterStudents`); as estatísticas usam os alunos filtrados (e só ativos, se marcado). Na análise
individual, "Turma" é sempre a turma toda (no recorte de grupo). **Cada grupo de atividades tem cor
própria** (`--chart-n`) em legendas, cabeçalhos da tabela e do mapa, médias e análise.

Barra de filtros: seletor de **aluno** ("Todos os alunos" ou aluno específico —
preenchido automaticamente ao vir do botão **Ver notas** em **Situação do Aluno** / aba **Alunos**,
com chip de filtro ativo e botão "Limpar filtros"), busca por nome, filtro por **situação**,
filtro por **grupo de atividades** e toggle "Só com atividades sem nota".

Quando **nenhum aluno específico** está selecionado, exibe um painel de **Destaques da turma** com
nomes clicáveis (abrir análise individual): maiores notas (top 3), menores notas / atenção
prioritária (3 menores), atividades com menor e maior média da turma, e alunos com mais atividades
sem nota.

Sub-abas (mantendo todos os dados consolidados originais):

1. **Alunos** — tabela ordenável: composição empilhada com marca de 60 %, pontos por grupo, total,
   máximo possível, situação, nº sem nota; clicar abre a análise do aluno (e aplica o filtro de aluno).
2. **Atividades** — mapa de calor aluno × atividade (% da nota máxima; sem nota = hachurado) e
   média da turma por atividade (valor, média em pontos, %, marca de 60 %), respeitando os filtros
   de busca, situação e grupo.
3. **Análise do aluno** — utiliza o seletor de aluno unificado da barra de filtros; total, falta
   para 60, máximo, posição (com empate padrão de competição); barras aluno × turma por grupo e por
   atividade.

*Fora de escopo (específico do protótipo DIW):* "Provas por questão" (aproveitamento por
questão/tema vem de banco de questões e ajuste manual, sem equivalente genérico na API).

### Aluno

Sub-aba **Consolidação e PDF** da aba Notas do aluno (`StudentGradesConsolidation`): total,
situação, quanto falta para 60 %, máximo possível; barras por grupo e tabela por atividade
(nota/valor, %, prazo, "sem nota"). Mesmo botão **Gerar PDF** (resumo + grupos + atividades).
O 60 % da consolidação (pontos do escopo do curso) é independente da meta de 100 pontos da
simulação ([student-grades.md](student-grades.md)).

### PDF

`jsPDF` carregado **sob demanda** (`import()` no clique; não pesa no bundle da aba). A4 paisagem,
marcadores (outline) + índice clicável na página 2 (com paginação se exceder 2 colunas) + rodapé
"Página x de y". Professor: resumo (respeitando os filtros da tela, listados em "Filtros aplicados", e
"Estatísticas só com alunos ativos"; nas páginas por aluno a "Turma" é a turma toda), 1 Notas por aluno, 2 Atividades (mapa e médias), 3 Análise individual de cada
aluno (quando houver alunos). Aluno: resumo, grupos, atividades. Texto passa por `clean()` (fonte
Helvetica padrão do PDF não tem todos os glifos).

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
