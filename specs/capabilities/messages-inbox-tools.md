---
title: Mensagens — busca, filtros, lote e "Aguardando sua resposta"
status: implemented
domain: canvas
updated: 2026-12-17
---

# Mensagens — ferramentas da caixa de entrada

> Complementa [messages.md](messages.md). Vale na tela `/mensagens` e na aba Mensagens do curso,
> para todos os papéis. Regras puras em `src/lib/messageInsights.js` (testadas em node).

## Barra de filtros (`MessageFilterBar`)

- **Busca**: assunto, nomes dos participantes e texto da última mensagem; sem diferenciar
  maiúsculas nem acentos. Seletor **Todas | Não lidas | Aguardando resposta** (desenho de Mapa |
  Cartões; Não lidas e Aguardando resposta combinam, Todas desmarca as duas) e
  **Tipo** (só aparece depois de uma triagem por IA, ver [messages-ai-assist.md](messages-ai-assist.md)).
- Os filtros valem para a caixa de entrada e as favoritadas; as arquivadas não são filtradas.

## Ordem dos grupos (`/mensagens`, contexto "Todos os favoritos")

- Os grupos (cursos e "Mensagens diretas") são arrastados pelo título (ou Alt+↑/↓). A ordem fica
  em `message_preferences.groupOrder` (chaves `other`/id do curso); curso sem posição salva vai
  depois, na ordem de sempre. "Mensagens arquivadas" fica sempre embaixo.
- Favoritar/desfavoritar um curso (em Cursos) ajusta já os cursos da caixa em cache (o grupo
  aparece/some na hora) e a marca para buscar de novo em segundo plano
  (`invalidateAfterFavoriteChange`). No servidor, a rota de favorito corrige `is_favorite` na lista
  de cursos em cache (`updateUserCanvasCache`) em vez de rebaixá-la do Canvas.

## Lida / não lida

- O ponto de "não lida" vira botão: alterna `PUT /api/canvas/conversations/[id]` com
  `{ workflowState: 'read'|'unread' }` (exige só `viewMessages`). Atualiza o cache na hora e
  desfaz se falhar. Abrir a conversa (o Canvas marca como lida) também atualiza o cache.

## Ações em lote

- Caixa de seleção por linha e "selecionar todas as visíveis". Com seleção, aparece a barra só
  com o que muda algo: **Marcar como lida(s)** se há não lidas na seleção, **Marcar como não
  lida(s)** se há lidas (as duas se misturadas), e (com `sendMessages`) **Arquivar**.
- Uma chamada só: `PUT /api/canvas/conversations` `{ action: read|unread|archive, ids }` (até 500)
  → Canvas `PUT /conversations` com `event` (um job; o servidor espera o Progress até ~8 s).
  Lida/não lida muda a tela na hora (só as que mudam) e desfaz se falhar; arquivar tira as
  conversas quando o Canvas confirma (job ainda rodando: avisa e rebusca em 10 s).

## Aguardando sua resposta (ADR-0036)

O selo aparece quando **todas** valem:

1. A última mensagem não é sua (`properties` sem `last_author`).
2. A conversa está na caixa de entrada (não arquivada).
3. Conversa pequena: de 1 a 5 outras pessoas (`audience`; sem ele, `participants` menos você).
4. Há sinal de que esperam algo: você já escreveu nela (`last_authored_message_at`, ou uma
   mensagem sua na thread já carregada) **ou** a última mensagem tem "?". Com triagem por IA:
   `aviso` tira o selo; `duvida`, `pedido` e `problema` dão o selo mesmo sem os sinais.

- **Não precisa responder** esconde o selo até chegar mensagem nova (guarda o `last_message_at`
  daquele momento). Salvo na conta (`ui_preferences.message_preferences.dismissedAwaiting`,
  migração `21_ui_preferences_message_preferences.sql`), com cópia no navegador.

## Contador de não lidas

- `GET /api/canvas/messages/unread-count` (Canvas `/conversations/unread_count`) alimenta o
  tooltip do item Mensagens na Sidebar (sem selo visível; sem polling — busca ao montar, se
  vencida em 3 min, e após ações de mensagens).
- Nos cartões e no mapa de `/courses` (visão aluno), cada curso mostra quantas conversas
  dele estão não lidas (caixa já carregada; como a última mensagem, só conversas com curso certo, `conversationCourseId`).

## Arquivos-chave

`src/lib/messageInsights.js` · `src/lib/messagePreferences.js` ·
`src/components/MessageFilterBar.jsx` · `src/components/MessageList.jsx` ·
`src/app/api/canvas/messages/unread-count/route.js`.
