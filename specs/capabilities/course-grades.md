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

- **Pesos e regras de descarte do Canvas** ([ADR-0032](../decisions/0032-pesos-e-descartes-nas-notas.md)):
  a rota lê `group_weight` e `rules` (`drop_lowest`, `drop_highest`, `never_drop`) de cada grupo e
  `apply_assignment_group_weights` do curso. Sem peso efetivo e sem regra, vale o modo `points`
  (soma de pontos, corte de 60 % do total). Com peso efetivo ou alguma regra, vale o modo `canvas`:
  a nota segue o cálculo do Canvas na **escala 0–100** (corte = 60 pontos), com **dispensadas fora do
  grupo**, **sem nota = zero** e descarte por aluno (`src/lib/grades/gradeRules.js`). A
  "Distribuição de Pontos" mostra os **pesos** dos grupos, a legenda indica peso e regra de cada grupo
  (ex.: "peso 40 % · descarta a menor nota") e as tarefas **descartadas** de cada aluno aparecem
  marcadas na análise individual. A rota devolve `canvasFinal` (nota final do Canvas por aluno) e a
  tela mostra a **conferência**: quantos alunos divergem em mais de 0,5 ponto (só com `scope = all`).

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
- **Máximo possível** (por aluno) = total + tarefas pendentes + **entregas aguardando correção** (sem
  nota, `workflow_state` `submitted`/`pending_review`, não dispensadas — `student.awaiting`), cada
  uma pelo valor da tarefa. Tarefa lançada e sem entrega não entra. Vale nos dois modos (`points`/`canvas`).
- **Grupos** = grupos de atividades do Canvas (cores por posição, paleta `--chart-1..8`). Pontos,
  não pesos do Canvas. **Aprovação** = 60 % do total de pontos (`APROV_PCT`).
- **Situação**: `good` já atingiu 60 %; `warn` ainda alcança com os pendentes; `crit` não alcança.
  Sempre ícone + texto, nunca só cor.

### Professor

A aba **começa pelo cartão "Distribuição de Pontos"** (barra por grupo de tarefas — todo segmento mostra
seu valor, mesmo os pequenos —, pendentes hachurados, legenda "Grupos de tarefas:"). Os três botões
ficam **na mesma linha do título**, à direita, nesta ordem, **com a mesma identidade visual** (`btn btn-secondary` com ícone):
**Estatísticas gerais** (abre um **lightbox** — janela modal sobre a página, em portal —, `aria-haspopup="dialog"`), **Atualizar dados** e **Gerar PDF**. *Atualizar dados* refaz a leitura no Canvas ignorando o cache
do servidor (`GET .../grades?refresh=1` → `invalidateUserCanvasCache` do prefixo
`courseGrades:<curso>`) e atualiza a consulta no cliente (`refreshCourseGrades`).

O lightbox **Estatísticas gerais** (`GradesStatsDialog`; fechado por padrão) tem, no cabeçalho, a
opção "Só alunos ativos" (**inativo** = matrícula `inactive` no Canvas **ou** nota > 0 em menos da
metade das tarefas lançadas; o recorte também vale para as médias da sub-aba Atividades), o botão **Maximizar/Restaurar** (zoom: ocupa a tela toda, com gráfico e indicadores maiores) e o botão **Fechar**; também fecha ao clicar no fundo ou com `Esc`, prende o `Tab` no diálogo, trava a rolagem da página e devolve o foco ao botão que o abriu. Clicar no nome de um aluno na lista fecha o lightbox e abre a análise individual. Traz: média atual,
mediana, quantos já atingiram / dependem dos pendentes / não atingiram 60 %, **curva normal** das
notas (histograma + normal ajustada por média e desvio-padrão populacional, com marca do corte de
60 %; sem curva com menos de 2 alunos ou sem dispersão), **3 maiores e 3 menores notas** (nomes abrem
a análise individual) e **tarefas com lançamento de notas pendente** (nenhuma nota lançada, ou alunos
ainda sem nota). Não há caixas de "médias por atividade" nem de "mais atividades sem nota" na visão
geral.

As sub-páginas ficam num **controle de abas** (`tab-folder`, o mesmo do workspace do curso) com o
conteúdo — filtros incluídos — **dentro do painel da aba**.

Abas **Alunos, Atividades e Análise individual**, cada uma com filtros independentes:

1. **Alunos** — filtros: busca por nome, **grupo de tarefas** (recorta a consolidação da sub-aba:
   totais, máximo, corte de 60 % e situação passam a ser do grupo — `scopeToGroup`), **grupo de
   pessoas** (conjuntos de grupos do Canvas via `group-categories`, como a aba Alunos),
   situação e "só com tarefas sem nota". **Agrupar pessoas por…** cria seções por grupo
   (+ "Sem grupo") com colapsar/expandir (por seção e todas). Tabela ordenável: composição
   empilhada com marca de 60 %, pontos por grupo de tarefas, total, máximo, situação, nº sem nota.
   Clicar no **nome** do aluno abre a Análise individual dele. Acima da tabela: **Abreviar títulos (marcado por padrão)
   dos grupos** (cabeçalhos viram a sigla de `abbreviateAll` e a legenda mostra "Nome (SIGLA)"; o nome
   completo vai no hint) e **visibilidade dos grupos na própria legenda** (cada nome é um botão-etiqueta na cor do grupo, `aria-pressed`: clique
   marca/desmarca, esmaecido = oculto; botão final **Marcar todos / Desmarcar todos**; esconde colunas só na
   tabela — totais e barra seguem somando todos). Cabeçalhos em **duas linhas**: nome
   (**quebra de linha** ao estreitar, nunca cortado) e, abaixo, a pontuação (`/ 30,0`). Ao abreviar ou
   mudar os grupos visíveis, as colunas voltam a uma largura que comporta o título inteiro (o usuário
   reajusta depois). Colunas: Aluno (nome com o máximo da largura), **Ativo** (Sim/Não, ordenável),
   composição, grupos, total, máx. possível, situação e **Notas Pendentes**. Colunas **redimensionáveis** (arrastar a alça,
   ← → no teclado, duplo clique restaura; estado local, não persiste).
2. **Atividades** — **visibilidade dos grupos pelas legendas** (mesmo controle, nos dois quadros) e **Abreviar títulos das atividades** (marcado por padrão; sigla no cabeçalho, nome
   completo no hint; colunas mais estreitas) valem para o mapa e para a média por tarefa: mapa de calor aluno × tarefa (% da nota máxima; sem nota =
   hachurado; a **coluna com os nomes dos alunos fica congelada** na rolagem horizontal) e média da turma por tarefa (valor, média em pontos, %, marca de 60 %; coluna do nome com o título
   completo, hint idêntico e **colunas redimensionáveis**).
   Botão **Estatísticas das tarefas** (`btn btn-secondary`, como o das estatísticas gerais) na linha do
   título dos dois quadros abre um **popup visual** (`itemStats`/`itemInsights`, sobre os alunos
   considerados, sem nota = zero): cartões de destaque (maior média, menor média, maior dispersão —
   desvio-padrão em % do valor —, mais alunos abaixo de 60 %, mais sem nota); por tarefa, **diagrama de
   caixa** (mín., Q1, mediana, Q3, máx., média, marca de 60 %), **faixas de aproveitamento** (<20, 20–40,
   40–60, 60–80, ≥80 %) e números (média, mediana, desvio, mín.–máx., ≥ 60 %, sem nota); selos
   ▲ maior média / ▼ menor média / ≈ maior dispersão / ○ mais sem nota (k = 1 a 3 tarefas conforme o
   total); ordenação (ordem, menor/maior média, dispersão, abaixo de 60 %, sem nota).
3. **Análise individual** — o **dropdown de aluno** e a opção "Quadros lado a lado" (padrão: um sobre
   o outro; as tabelas de barras **rolam dentro do quadro** ao alargar colunas); total, falta para 60, máximo, posição
   (empate padrão de competição); barras aluno × turma por grupo de tarefas e por tarefa (nome completo, colunas redimensionáveis).

**Cor por grupo de tarefas** (`--chart-n`) em legendas, cabeçalhos da tabela e do mapa, médias e
análise; o nome do grupo sempre acompanha a cor.

**Formato numérico**: colunas numéricas **alinhadas à direita**; notas e pontos com **uma casa
decimal sempre exibida** (`fmt`: 45,0 · 7,5); percentuais inteiros. Vale para a tela e para o PDF.

*Fora de escopo (específico do protótipo DIW):* "Provas por questão" (aproveitamento por
questão/tema vem de banco de questões e ajuste manual, sem equivalente genérico na API).

### Aluno

Sub-aba **Consolidação e PDF** da aba Notas do aluno (`StudentGradesConsolidation`), com **Atualizar dados** e **Gerar PDF**: total,
situação, quanto falta para 60 %, máximo possível; barras por grupo e tabela por atividade
(nota/valor, %, prazo, "sem nota"). Mesmo botão **Gerar PDF** (resumo + grupos + atividades).
O 60 % da consolidação (pontos do escopo do curso) é independente da meta de 100 pontos da
simulação ([student-grades.md](student-grades.md)).

### PDF

`jsPDF` carregado **sob demanda** (`import()` no clique; não pesa no bundle da aba). A4 retrato,
marcadores (outline) + índice clicável na página 2 (com paginação se exceder 2 colunas) + rodapé
"Página x de y". O PDF é da **turma toda** (os filtros das sub-abas não o afetam) e respeita só
"Só alunos ativos". Professor: resumo (distribuição por grupo de tarefas primeiro, depois os
indicadores), **Estatísticas gerais** (curva normal, 3 maiores/menores notas, tarefas com lançamento
pendente), 1 Notas por aluno, 2 Atividades (mapa e médias), 3 Análise individual de cada aluno.
Aluno: resumo, grupos, tarefas. No retrato, as listas "por grupo" e "por tarefa" da análise individual ficam uma abaixo da outra, em largura total; o cabeçalho do mapa de calor se repete a cada página. Mesmas regras de formato da tela (números à direita, uma casa
decimal) e legenda "Grupos de tarefas:". Texto passa por `clean()` (fonte Helvetica padrão do PDF
não tem todos os glifos).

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
