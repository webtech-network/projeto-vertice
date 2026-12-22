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

// Lote: aplica `patchOf(conversa)` (objeto ou null) às conversas de `ids` numa
// só passada — uma atualização por lista em cache, não uma por conversa.
export function patchConversations(prev, ids, patchOf) {
  if (!prev?.conversations) return prev;
  const wanted = new Set(ids);
  let changed = false;
  const conversations = prev.conversations.map((c) => {
    if (!wanted.has(c.id)) return c;
    const patch = patchOf(c);
    if (!patch) return c;
    changed = true;
    return { ...c, ...patch };
  });
  return changed ? { ...prev, conversations } : prev;
}

export function removeConversations(prev, ids) {
  if (!prev?.conversations) return prev;
  const wanted = new Set(ids);
  const conversations = prev.conversations.filter((c) => !wanted.has(c.id));
  return conversations.length === prev.conversations.length ? prev : { ...prev, conversations };
}

// Favoritou/desfavoritou um curso: a caixa de Mensagens agrupa pelos cursos do
// payload (só favoritos publicados), então ajusta a lista já — o grupo aparece
// ou some na hora; a revalidação em segundo plano completa as conversas.
export function setFavoriteCourse(prev, course, isFavorite) {
  if (!prev?.courses || !course) return prev;
  const others = prev.courses.filter((c) => String(c.id) !== String(course.id));
  const courses = isFavorite && course.workflow_state === 'available' ? [...others, course] : others;
  return { ...prev, courses };
}
