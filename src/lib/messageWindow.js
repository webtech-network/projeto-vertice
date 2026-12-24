// Conversa em outra janela (ADR-0037): abre a janela, leva o rascunho junto e
// avisa a janela principal do que aconteceu lá.

const CHANNEL_NAME = 'vertice:messaging';
const DRAFT_PREFIX = 'vertice:message-window-draft:';
const WIDTH = 620;
const HEIGHT = 760;

export function messageWindowPath(conversationId, courseId = null) {
  const path = `/mensagens/janela/${encodeURIComponent(conversationId)}`;
  return courseId ? `${path}?course=${encodeURIComponent(courseId)}` : path;
}

function windowFeatures(opener) {
  // Encostada à direita da janela atual, para sobrar tela à esquerda.
  const left = Math.max(0, Math.round((opener.screenX || 0) + (opener.outerWidth || WIDTH) - WIDTH));
  const top = Math.max(0, Math.round((opener.screenY || 0) + 40));
  return `popup=yes,width=${WIDTH},height=${HEIGHT},left=${left},top=${top}`;
}

function removeDraft(conversationId) {
  try {
    window.localStorage.removeItem(`${DRAFT_PREFIX}${conversationId}`);
  } catch {
    // storage indisponível
  }
}

// Lê e apaga o rascunho deixado pela janela que abriu a conversa.
export function takeMessageDraft(conversationId) {
  try {
    const draft = window.localStorage.getItem(`${DRAFT_PREFIX}${conversationId}`);
    removeDraft(conversationId);
    return draft;
  } catch {
    return null;
  }
}

// 'opened' | 'focused' (já estava aberta; não recarrega, para não perder o que
// foi digitado lá) | 'blocked' (bloqueador de pop-ups). Chamar direto no clique.
export function openMessageWindow(conversationId, { courseId = null, draft = '' } = {}) {
  if (draft.trim()) {
    try {
      window.localStorage.setItem(`${DRAFT_PREFIX}${conversationId}`, draft);
    } catch {
      // sem storage o rascunho não viaja; sem confirmação, o popup continua aberto
    }
  }

  // URL vazia: reaproveita a janela desta conversa sem recarregá-la.
  const opened = window.open('', `vertice-mensagem-${conversationId}`, windowFeatures(window));
  if (!opened) {
    removeDraft(conversationId);
    return 'blocked';
  }

  let alreadyOpen = false;
  try {
    alreadyOpen = opened.location.pathname === messageWindowPath(conversationId);
  } catch {
    // janela em outra origem: navega de volta
  }
  if (alreadyOpen) removeDraft(conversationId);
  else opened.location.href = messageWindowPath(conversationId, courseId);
  opened.focus();
  return alreadyOpen ? 'focused' : 'opened';
}

// Eventos: { type: 'read' | 'replied' | 'starred' | 'archived' | 'unarchived' | 'draft-taken',
// conversationId, courseId?, starred? } — da janela da conversa para a principal —
// e { type: 'bulk', action: 'read' | 'unread' | 'archive', ids } — ação em lote da
// principal, para a janela da conversa se atualizar (a principal o ignora).
export function notifyMessaging(event) {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.postMessage(event);
  channel.close();
}

export function subscribeMessaging(handler) {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.onmessage = (e) => {
    if (e.data && typeof e.data === 'object') handler(e.data);
  };
  return () => channel.close();
}
