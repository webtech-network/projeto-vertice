// O Canvas sobrescreve o estado lida/não lida ao arquivar (vira só "archived"),
// então ao desarquivar ele não sabe mais como a conversa estava. Guardamos aqui,
// neste navegador, o estado de cada conversa arquivada pelo Vértice para
// devolvê-la como estava — sem marcar como lida uma mensagem que não foi lida.
// Só ids e 'unread'/'read' (nada do conteúdo); falhas de storage são ignoradas.
const KEY_PREFIX = 'vertice:archived-read-state';
const MAX_ENTRIES = 500;

function storageKey(userId) {
  return userId != null && userId !== '' ? `${KEY_PREFIX}:${String(userId)}` : KEY_PREFIX;
}

// Prefixo não-numérico garante que Object.keys() preserve a ordem de inserção
// (chaves inteiras puras em JS são sempre ordenadas numericamente, quebrando LRU).
function entryKey(conversationId) {
  return `c:${String(conversationId)}`;
}

function readAll(userId) {
  if (typeof window === 'undefined') return {};
  try {
    const parsed = JSON.parse(window.localStorage.getItem(storageKey(userId)) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(map, userId) {
  if (typeof window === 'undefined') return;
  try {
    const ids = Object.keys(map);
    // Teto simples: descarta os mais antigos (inseridos primeiro).
    for (const id of ids.slice(0, Math.max(0, ids.length - MAX_ENTRIES))) delete map[id];
    window.localStorage.setItem(storageKey(userId), JSON.stringify(map));
  } catch {
    // sem storage: desarquivar cai no padrão (não lida)
  }
}

export function rememberReadState(conversationId, workflowState, userId = null) {
  const state = workflowState === 'unread' ? 'unread' : 'read';
  const key = entryKey(conversationId);
  const map = readAll(userId);
  delete map[key]; // reinsere no fim
  map[key] = state;
  writeAll(map, userId);
}

// 'unread' quando não há registro: uma mensagem arquivada em outro lugar nunca
// é marcada como lida sem o usuário ter lido.
export function recallReadState(conversationId, userId = null) {
  const map = readAll(userId);
  const key = entryKey(conversationId);
  const val = map[key] ?? map[String(conversationId)];
  return val === 'read' ? 'read' : 'unread';
}

export function forgetReadState(conversationId, userId = null) {
  const map = readAll(userId);
  const key = entryKey(conversationId);
  const legacyKey = String(conversationId);
  let changed = false;
  if (key in map) {
    delete map[key];
    changed = true;
  }
  if (legacyKey in map) {
    delete map[legacyKey];
    changed = true;
  }
  if (changed) writeAll(map, userId);
}
