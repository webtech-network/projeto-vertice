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

- **Abrir em nova janela** (ler e responder à parte): [message-window.md](message-window.md).

## Tela `/mensagens` (professor e aluno)

- `MessageBrowser` busca `GET /api/canvas/messages`: `courses` (favoritos publicados) +
  `conversations` (favoritos via `filter[]` + inbox, cada busca até 3 páginas/300 → `truncated`; o que não é de favorito cai em
  "Mensagens diretas").
- Cursos vêm de `listCourses` como professor **e** como aluno (`enrollmentType: 'student'`),
  unidos por `id`; falha na busca como aluno vira `[]` (não derruba a rota).
- Aluno sem cursos favoritos vê todas as conversas em "Mensagens diretas". A tela vazia só
  aparece quando não há cursos **e** não há conversas.
- Regras de destinatário do **professor** (`ComposeMessage`, `listCourseStudents`) não mudam.
- **Compose do aluno** (destinatários validados no servidor): [messages-ai-assist.md](messages-ai-assist.md).
- **Favoritar, favoritadas e arquivadas**: [messages-starred-archived.md](messages-starred-archived.md).

- **Listas longas**: `MessageList` desenha 30 linhas por vez e mostra "Mostrar mais (N restantes)"
  (a conversa mais recente que `focusLatest` abre é sempre incluída); `CourseFiles` faz o mesmo
  com 50. Os painéis `ComposeMessage`, `NewMessagePanel`, `StudentReport` e `CourseFiles` são
  carregados sob demanda (`next/dynamic`).

- Busca, filtros, lote, "Aguardando resposta", contador e ordem dos grupos:
  [messages-inbox-tools.md](messages-inbox-tools.md). Tarefa, atividade citada, quem não entregou,
  modelos, rascunho e IA: [messages-ai-assist.md](messages-ai-assist.md).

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
