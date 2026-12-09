// Operações puras sobre o payload `{ conversations, ... }` das listas de
// mensagens em cache. Sem dependências: messageCache.js aplica nas consultas.

export function patchConversation(prev, conversationId, patch) {
  if (!prev?.conversations || !prev.conversations.some((c) => c.id === conversationId)) return prev;
  return {
    ...prev,
    conversations: prev.conversations.map((c) => (c.id === conversationId ? { ...c, ...patch } : c)),
  };
}

export function removeConversation(prev, conversationId) {
  if (!prev?.conversations || !prev.conversations.some((c) => c.id === conversationId)) return prev;
  return { ...prev, conversations: prev.conversations.filter((c) => c.id !== conversationId) };
}
