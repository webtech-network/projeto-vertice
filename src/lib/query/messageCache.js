import { getQueryClient } from './queryClient';
import {
  patchConversation,
  patchConversations,
  removeConversation,
  removeConversations,
} from './messageListOps';

// Atualiza conversas já em cache nas listas que as contêm — caixa de entrada,
// mensagens de qualquer curso e arquivadas —, para estrela, "Mensagens
// favoritadas" e arquivar/desarquivar reagirem sem esperar a revalidação.
const isInbox = (query) => query.queryKey[0] === 'canvas' && query.queryKey[1] === 'messages';
const isArchivedList = (query) => isInbox(query) && query.queryKey[2] === 'archived';
const isCourseMessages = (query) =>
  query.queryKey[0] === 'canvas' && query.queryKey[1] === 'courses' && query.queryKey[3] === 'messages';
const isMessageList = (query) => isInbox(query) || isCourseMessages(query);

export function cancelMessageListQueries() {
  return getQueryClient().cancelQueries({ predicate: isMessageList }).catch(() => {});
}

export function patchConversationInCaches(conversationId, patch) {
  getQueryClient().setQueriesData({ predicate: isMessageList }, (prev) =>
    patchConversation(prev, conversationId, patch),
  );
}

// Arquivar: tira da caixa de entrada e das mensagens do curso já; a lista de
// arquivadas busca de novo (a conversa passa a existir lá).
export function removeConversationFromActiveCaches(conversationId) {
  getQueryClient().setQueriesData(
    { predicate: (query) => isMessageList(query) && !isArchivedList(query) },
    (prev) => removeConversation(prev, conversationId),
  );
}

// Desarquivar: some da lista de arquivadas já; a caixa de entrada revalida.
export function removeConversationFromArchivedCaches(conversationId) {
  getQueryClient().setQueriesData({ predicate: isArchivedList }, (prev) =>
    removeConversation(prev, conversationId),
  );
}

// Lote (ações em lote da lista): uma atualização por lista em cache.
// `stateById` = Map id → workflow_state a gravar.
export function setReadStatesInCaches(stateById) {
  getQueryClient().setQueriesData(
    { predicate: (query) => isMessageList(query) && !isArchivedList(query) },
    (prev) =>
      patchConversations(prev, [...stateById.keys()], (c) =>
        c.workflow_state === stateById.get(c.id) ? null : { workflow_state: stateById.get(c.id) },
      ),
  );
}

export function removeConversationsFromActiveCaches(ids) {
  getQueryClient().setQueriesData(
    { predicate: (query) => isMessageList(query) && !isArchivedList(query) },
    (prev) => removeConversations(prev, ids),
  );
}
