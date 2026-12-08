// O Canvas sobrescreve o estado lida/não lida ao arquivar (vira só "archived"),
// então ao desarquivar ele não sabe mais como a conversa estava. Guardamos aqui,
// neste navegador, o estado de cada conversa arquivada pelo Vértice para
// devolvê-la como estava — sem marcar como lida uma mensagem que não foi lida.
// Só ids e 'unread'/'read' (nada do conteúdo); falhas de storage são ignoradas.
const KEY = 'vertice:archived-read-state';
const MAX_ENTRIES = 500;

function readAll() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(map) {
  try {
    const ids = Object.keys(map);
    // Teto simples: descarta os mais antigos (inseridos primeiro).
    for (const id of ids.slice(0, Math.max(0, ids.length - MAX_ENTRIES))) delete map[id];
    window.localStorage.setItem(KEY, JSON.stringify(map));
  } catch {
    // sem storage: desarquivar cai no padrão (não lida)
  }
}

export function rememberReadState(conversationId, workflowState) {
  const state = workflowState === 'unread' ? 'unread' : 'read';
  const map = readAll();
  delete map[conversationId]; // reinsere no fim
  map[conversationId] = state;
  writeAll(map);
}

// 'unread' quando não há registro: uma mensagem arquivada em outro lugar nunca
// é marcada como lida sem o usuário ter lido.
export function recallReadState(conversationId) {
  return readAll()[conversationId] === 'read' ? 'read' : 'unread';
}

export function forgetReadState(conversationId) {
  const map = readAll();
  if (conversationId in map) {
    delete map[conversationId];
    writeAll(map);
  }
}
