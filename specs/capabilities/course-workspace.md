---
title: Workspace do curso (tabs integradas)
status: implemented
domain: canvas
updated: 2026-11-19
---
# Workspace do curso

> A visão integrada de um curso — abas **Anotações / Atividades / Notas / Mensagens / Alunos / Arquivos** — que
> substituiu as antigas páginas separadas `atividades`/`mensagens`/`alunos`. Renderizada em
> dois lugares: inline (linha expandida do `CourseBrowser`) e em tela cheia (`/courses/[id]`).

## Comportamento

- `CourseWorkspaceTabs.jsx` (`'use client'`) tem abas **Notas** (visão aluno: `notas-aluno`,
  [student-grades.md](student-grades.md); visão professor/tutor: `consolidacao`,
  [course-grades.md](course-grades.md)), **Anotações** (`notas`), **Atividades**, **Mensagens**,
  **Alunos** (oculta na visão aluno legada) e **Arquivos**. Cada aba pode ser **reordenada por
  drag-and-drop** (arrastando o botão da aba na barra `.tab-folder`), com a ordem salva em
  `vertice:course-tabs-order` (`localStorage`) e `ui_preferences.course_tabs_order` (Postgres).
  Cada aba busca seus dados **lazily, só na primeira vez que abre** (nunca todas de uma vez).
  Default: primeira aba visível (**Notas** quando o usuário está como aluno no curso, ou
  **Anotações** nos demais papéis, respeitando a ordem customizada); `?tab=` preseleciona (ex.:
  link de tarefa atrelada a uma atividade do Canvas).
- **Papel só na visão do curso** ([course-roles.md](course-roles.md)): o que muda entre aluno e
  professor (aba Notas, aba Alunos, ações de professor em Atividades) vale **apenas ao clicar em um
  curso**, pelo papel da pessoa **naquele curso**. O selo do papel no Topbar aparece só aqui. O
  Dashboard não segue esse papel por enquanto; quando for refeito, a pessoa poderá escolher widgets
  conforme o papel que tem nos cursos.
- **Atalho Alunos → Notas (professor/tutor)**: na aba **Alunos** (`StudentReport.jsx`), o botão
  **Ver notas** na coluna Ações (e no cabeçalho de **Situação do Aluno**) abre a aba **Notas**
  (`consolidacao`) já posicionada em **Análise do aluno** com aquele aluno pré-selecionado.
- Todas as leituras das abas passam pelo cache de consultas ([ADR-0015](../decisions/0015-cache-local-tanstack-query.md),
  `src/lib/query/canvasQueries.js`): pintam na hora a partir do cache e revalidam em segundo
  plano. **Atividades**/**Alunos** na faixa `volatile` (contadores e notas); **Mensagens** do
  curso na faixa `live`. Trocar entre cursos expandidos não volta ao Canvas.
- **Alunos**: no modo legado (ADR-0027) é oculta em visão Aluno; com `ROLES_ENABLED=true` ([ADR-0028](../decisions/0028-roles-granulares-e-guardas-api.md)), fica acessível a **todos os papéis** (`viewStudents: true`) para consulta do roster do curso, mantendo notas, engajamento/risco e exportação CSV docente restritos a `teacher`/`ta` (`viewStudentAnalytics`) e envio de mensagem individual condicionado a `sendMessages`.
- **Mensagens**/**Alunos**/**Arquivos** precisam da sessão Canvas (`/api/canvas/status`, faixa `stable`) e
  das integrações de IA (`/api/ai/integrations/configured`, faixa `volatile`), buscadas como
  consultas próprias na primeira dessas abas. Falha degrada para defaults vazios (picker de IA
  some). Enviar mensagem invalida as mensagens do curso e a caixa de entrada.
- `/courses/[courseId]/page.jsx` (Server): `requireCanvasIntegration` → `CanvasNotConnected`
  se sem integração; **não chama o Canvas**. `CoursePageContent.jsx` (cliente) resolve nome e
  código do curso pelo cache (lista de cursos, faixa `stable`; senão
  `GET /api/canvas/courses/[courseId]`) e só então monta `ContextBanner` e
  `CourseWorkspaceTabs` (as Anotações dependem do `course_code`). `loading.jsx` no segmento
  dá resposta imediata ao navegar ([ADR-0016](../decisions/0016-refresh-single-flight-leituras-paralelas.md)).
- **Ordem** ([ADR-0023](../decisions/0023-ordem-cronologica-no-curso.md)): dentro do curso, as
  listas seguem o tempo — Atividades por prazo ([atividades.md](atividades.md)), Arquivos por envio e
  Mensagens abrindo a última conversa ([messages.md](messages.md)).
- **Aba Arquivos** (`CourseFiles.jsx`, todos os papéis): `GET /api/canvas/courses/[id]/files`
  (só metadados: nome, `created_at`, tamanho, tipo; faixa `volatile`, lazy como as outras abas).
  Ordem **mais recente primeiro** por padrão; dropdown **Mais recente / Mais antigo** (por
  `created_at`), cabeçalhos ordenáveis (Arquivo, Enviado em, Tamanho — o dropdown mostra "Ordenado por coluna"
  quando outra coluna manda) e busca por nome (cliente). Cada linha abre o arquivo no Canvas
  (`<baseUrl>/courses/<id>/files/<fileId>`, daí a dependência da sessão). Estados: carregando;
  **vazio** ("Nenhum arquivo enviado neste curso ainda." — inclui resposta `null`/`[]` **e** 401/403 do
  Canvas, que ele devolve tanto para curso sem arquivos quanto para Arquivos oculto ao papel,
  indistinguíveis); **erro** (alerta, só para falha real: rede/5xx/404). Sem paginação na UI:
  a rota busca todas as páginas do Canvas.
- **Padrão visual das abas de lista** (Atividades, Mensagens, Arquivos — toda aba nova segue):
  linha de controles em `.browser-controls` (busca `.search-input` e seletores com a mesma altura,
  borda `--line` e fundo `--paper-raised`; grupos de filtro em `.segmented`); tabela `.data-table`
  dentro de `.data-table-wrap`; **cabeçalhos ordenáveis** com `.th-sort-btn` + `SortIcon` (e
  `aria-sort`), nunca texto solto no `<th>` (que fica sem padding); primeira coluna de ícone/estado
  em `.status-cell`, nome em `.course-name-cell`, valores em `.pending-cell` e botões em
  `.actions-cell` com `.btn.btn-icon`; coluna final **"Ações"**. Em Arquivos a ordenação por
  coluna (nome/data/tamanho) e o dropdown "Mais recente/Mais antigo" são a mesma ordenação — o
  dropdown só controla a data; ordenando por outra coluna ele mostra "Ordenado por coluna".
- **Foco ao chegar pelo `CourseBrowser`**: `CourseWorkspaceTabs` aceita `focusNearest`
  (Atividades → rola e destaca a entrega mais próxima) e `focusLatestMessage` (Mensagens → abre a
  conversa mais recente). O `CourseBrowser` remonta as abas (`key` com um token) para reaplicar o
  foco mesmo com o curso já aberto; chegando por aba normal, nada é rolado.
- **Visão de aluno** (`useRole(courseId).isStudentView`, papéis **por curso** — ver `course-roles.md`):
  em **Atividades** entra a coluna **Nota** (`submission.score / points_possible`, "Dispensado" ou "—";
  vem de `include[]=submission` na rota de atividades quando o papel tem `viewGrades`), somem pendências
  e as ações de professor (correção, importar questões, pares) e ficam só **Comentar** (abre no Canvas
  `/courses/:c/assignments/:a/submissions/:meuId`, nova aba) e **Mensagem** (quando `sendMessages` e
  `viewMessages` estão liberados: vai à aba Mensagens com o compose aberto, assunto = nome da atividade e
  professores pré-selecionados; nada é enviado sozinho). Para `observer` e `designer` (Q-024), ações que
  exigem `viewGrades`, `sendMessages` ou `useMessageAI` permanecem ocultas na UI.
  (Sobre a aba Alunos, veja o item acima: oculta no modo legado, roster visível sem notas/engajamento/CSV com `ROLES_ENABLED=true`.)
- `courses/[id]/atividades|mensagens|alunos/page.jsx` são **redirects finos** para
  `/courses/[id]?tab=...` (preservam bookmarks/histórico).

## Arquivos-chave

- [page.jsx](src/app/(dashboard)/courses/[courseId]/page.jsx) · `CoursePageContent.jsx` · `loading.jsx` ·
  [CourseWorkspaceTabs.jsx](src/components/CourseWorkspaceTabs.jsx) ·
  [CourseFiles.jsx](src/components/CourseFiles.jsx) ·
  [files/route.js](src/app/api/canvas/courses/[courseId]/files/route.js) ·
  `ActiveWorkspaceCourseBanner.jsx`, `ContextBanner.jsx`.

## Dados e persistência

- `course_workspace_links` (PK `user_id, course_id, workspace_id`) liga um curso do Canvas a um ou mais workspaces
  (ver [workspaces.md](workspaces.md)).

## Dependências

- [course-grades.md](course-grades.md) · [atividades.md](atividades.md) · [messages.md](messages.md) · [course-notes.md](course-notes.md) ·
  [student-engagement.md](student-engagement.md) · [workspaces.md](workspaces.md)
