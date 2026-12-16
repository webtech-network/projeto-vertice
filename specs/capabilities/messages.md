---
title: Mensagens do Canvas
status: implemented
domain: canvas
updated: 2026-12-16
---

# Mensagens do Canvas

> A aba "Mensagens" do workspace do curso: caixa de entrada do Canvas com composição,
> resposta e assistência de IA (sugerir resposta / melhorar texto).

## Comportamento

- `CourseWorkspaceTabs` busca `GET /api/canvas/courses/[courseId]/messages` (lazy, na primeira
  abertura da aba) e renderiza `ComposeMessage` + `MessageList`.
- `MessageList`: lista conversas (`listConversations` com `filter: ['course_<id>']`), expande a
  thread sob demanda (`getConversation`), responder (`replyToConversation`), arquivar
  (`archiveConversation`).
- **Última mensagem** (`focusLatest`, vindo do contador de mensagens do `CourseBrowser`): abre a
  conversa com o `last_message_at` mais recente (fallback `start_at`), carrega a thread e rola até ela.
  A lista já vem ordenada por data decrescente; o foco só expande e posiciona. Uma vez por montagem.
- `ComposeMessage`: nova conversa (`createConversation`, `group_conversation:false` — cópia
  individual; chunk manual se >100 destinatários), destinatários "os alunos do curso" via
  `listCourseStudents`. `StudentMessageModal` manda a um aluno específico.
- IA: "Sugerir resposta com IA" (`suggestReply`) no `MessageList` e "Melhorar com IA"
  (`improveMessage`) no `ComposeMessage`/`StudentMessageModal` — usam as integrações
  configuradas (picker some se nenhuma).

- **Abrir em nova janela**: qualquer conversa pode ser lida e respondida numa janela própria —
  ver [message-window.md](message-window.md).

## Tela `/mensagens` (professor e aluno)

- `MessageBrowser` busca `GET /api/canvas/messages`: `courses` (favoritos publicados) +
  `conversations` (favoritos via `filter[]` + inbox completa; o que não é de favorito cai em
  "Mensagens diretas").
- Cursos vêm de `listCourses` como professor **e** como aluno (`enrollmentType: 'student'`),
  unidos por `id`; falha na busca como aluno vira `[]` (não derruba a rota).
- Aluno sem cursos favoritos vê todas as conversas em "Mensagens diretas". A tela vazia só
  aparece quando não há cursos **e** não há conversas.
- Regras de destinatário do **professor** (`ComposeMessage`, `listCourseStudents`) não mudam.
- **Compose do aluno**: seletor múltiplo (busca + chips) de professores e colegas, vindos de
  `GET /api/canvas/courses/[id]/recipients` (Canvas `/search/recipients`, `course_<id>_teachers` /
  `course_<id>_students`, já filtrado pelas permissões do usuário). O `POST …/messages` aceita
  `recipients: [ids]` e **valida cada id contra essa mesma lista no servidor** (nunca confia no
  cliente); cada destinatário recebe uma cópia individual. Guarda (`requireRole`, ação
  `sendMessages`, papéis do **curso**): com `recipients`, qualquer papel com a permissão envia; sem
  `recipients` (envio em massa), só `teacher`/`ta` do curso. O aluno não vê "Enviar aos alunos".
- **Favoritar, favoritadas e arquivadas** (iguais para **todos os papéis**: professor, aluno, tutor…,
  na tela Mensagens e na aba Mensagens do curso): cada linha tem uma **estrela** (`starred` do
  Canvas — `PUT /api/canvas/conversations/[id]` com `{ starred }`, exige só `viewMessages`) e a
  coluna **Ações** traz **Responder** e **Arquivar**. Há duas seções:
  **Mensagens favoritadas** (fechada por padrão; fica **dentro de cada grupo** — Mensagens diretas ou
  o curso —, acima da tabela, e as favoritas saem da tabela principal; na aba do curso, acima da lista) e **Mensagens arquivadas** (**abaixo**; `GET /api/canvas/messages/archived[?course=id]`, Canvas `scope=archived`, até 300,
  buscadas ao abrir a seção). Com um curso escolhido no Contexto (ou na aba do curso), as duas
  seções mostram só as daquele curso. Arquivar só muda o estado no Canvas (pasta Arquivadas de lá). Na seção de arquivadas, a ação **Desarquivar**
  (`PUT …/conversations/[id]` com `{ archived: false, workflowState }`) devolve a
  conversa à Caixa de Entrada **sem marcá-la como lida**: o Canvas perde o estado ao arquivar, então
  o Vértice guarda no navegador (`archivedReadState.js`, `localStorage` escopado por usuário, só id + lida/não lida) como a
  conversa estava e a restaura (`workflowState` no corpo); sem registro (arquivada fora do Vértice),
  volta como não lida (`unread`). Desarquivar e arquivar exigem `sendMessages`; favoritar, só
  `viewMessages`.

- **Listas longas**: `MessageList` desenha 30 linhas por vez e mostra "Mostrar mais (N restantes)"
  (a conversa mais recente que `focusLatest` abre é sempre incluída); `CourseFiles` faz o mesmo
  com 50. Os painéis `ComposeMessage`, `NewMessagePanel`, `StudentReport` e `CourseFiles` são
  carregados sob demanda (`next/dynamic`).

## Arquivos-chave

- `src/app/api/canvas/messages/route.js` · `src/components/MessageBrowser.jsx`.

- [ComposeMessage.jsx](src/components/ComposeMessage.jsx) · [MessageList.jsx](src/components/MessageList.jsx) ·
  `StudentMessageModal.jsx` · `src/app/api/canvas/courses/[courseId]/messages/route.js` ·
  `src/app/api/canvas/courses/[courseId]/students/route.js`.

## Contratos

- [canvas-api.md](../contracts/canvas-api.md) — `listConversations`, `getConversation`,
  `archiveConversation`, `replyToConversation`, `createConversation`, `listCourseStudents`.
- [ai-adapter-contract.md](../contracts/ai-adapter-contract.md) — `suggestReply`, `improveMessage`.

## Dependências

- [course-workspace.md](course-workspace.md) · [ai-integrations.md](ai-integrations.md) ·
  [prompt-customization.md](prompt-customization.md)
