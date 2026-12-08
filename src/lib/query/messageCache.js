import { getQueryClient } from './queryClient';

// Altera uma conversa já em cache (favoritar) em todas as listas que a contêm:
// caixa de entrada, mensagens de qualquer curso e arquivadas. Evita esperar a
// revalidação para a estrela e a seção "Mensagens favoritadas" reagirem.
const isMessageList = (query) =>
  (query.queryKey[0] === 'canvas' && query.queryKey[1] === 'messages') ||
  (query.queryKey[0] === 'canvas' && query.queryKey[1] === 'courses' && query.queryKey[3] === 'messages');

export function patchConversationInCaches(conversationId, patch) {
  getQueryClient().setQueriesData({ predicate: isMessageList }, (prev) =>
    prev?.conversations
      ? {
          ...prev,
          conversations: prev.conversations.map((c) => (c.id === conversationId ? { ...c, ...patch } : c)),
        }
      : prev,
  );
}

// Arquivar: tira da caixa de entrada/curso e deixa a lista de arquivadas
// buscar de novo (a conversa passa a existir lá).
export function removeConversationFromActiveCaches(conversationId) {
  getQueryClient().setQueriesData(
    {
      predicate: (query) =>
        isMessageList(query) && !(query.queryKey[1] === 'messages' && query.queryKey[2] === 'archived'),
    },
    (prev) =>
      prev?.conversations
        ? { ...prev, conversations: prev.conversations.filter((c) => c.id !== conversationId) }
        : prev,
  );
}

// Desarquivar: some da lista de arquivadas já; a caixa de entrada revalida.
export function removeConversationFromArchivedCaches(conversationId) {
  getQueryClient().setQueriesData(
    { predicate: (query) => query.queryKey[0] === 'canvas' && query.queryKey[1] === 'messages' && query.queryKey[2] === 'archived' },
    (prev) =>
      prev?.conversations
        ? { ...prev, conversations: prev.conversations.filter((c) => c.id !== conversationId) }
        : prev,
  );
}
