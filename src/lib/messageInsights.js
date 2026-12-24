// Regras puras da caixa de entrada (specs/capabilities/messages-inbox-tools.md e
// messages-ai-assist.md): busca, filtros, "Aguardando sua resposta" (ADR-0036),
// atividades citadas, triagem e variáveis de modelos. Sem React nem rede —
// testáveis com `node --test`.

export const AWAITING_MAX_OTHERS = 5;
export const TRIAGE_CATEGORIES = ['duvida', 'pedido', 'problema', 'aviso', 'outro'];
export const TRIAGE_LABELS = {
  duvida: 'Dúvida',
  pedido: 'Pedido',
  problema: 'Problema',
  aviso: 'Aviso',
  outro: 'Outro',
};
const EXPECTS_REPLY = new Set(['duvida', 'pedido', 'problema']);

export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export function matchesSearch(conversation, query) {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = normalizeText(
    [
      conversation.subject,
      conversation.last_message,
      conversation.context_name,
      ...(conversation.participants || []).map((p) => p.name),
    ].join(' '),
  );
  return terms.every((t) => haystack.includes(t));
}

// Outras pessoas da conversa: `audience` (ids sem o usuário atual), ou os
// participantes menos o usuário quando o Canvas não manda `audience`.
export function otherPeopleCount(conversation, currentUserId) {
  if (Array.isArray(conversation.audience)) return conversation.audience.length;
  const participants = conversation.participants || [];
  return participants.filter((p) => String(p.id) !== String(currentUserId)).length;
}

export function lastMessageIsMine(conversation) {
  return Boolean(conversation.properties?.includes('last_author'));
}

// `triageCategory` só vale se ainda for da mensagem atual (quem chama confere).
// `threadMessages`: mensagens já carregadas da thread, quando houver.
export function isAwaitingReply(conversation, { currentUserId, dismissedAt, triageCategory, threadMessages } = {}) {
  if (!conversation) return false;
  if (conversation.workflow_state === 'archived') return false;
  if (lastMessageIsMine(conversation)) return false;
  const others = otherPeopleCount(conversation, currentUserId);
  if (others < 1 || others > AWAITING_MAX_OTHERS) return false;
  if (dismissedAt && dismissedAt === (conversation.last_message_at || conversation.start_at || '')) return false;

  if (triageCategory === 'aviso') return false;
  if (EXPECTS_REPLY.has(triageCategory)) return true;

  const wroteBefore =
    Boolean(conversation.last_authored_message_at) ||
    Boolean(threadMessages?.some((m) => String(m.author_id) === String(currentUserId)));
  const asks = String(conversation.last_message ?? '').includes('?');
  return wroteBefore || asks;
}

// Triagem guardada por conversa; só vale enquanto a última mensagem é a mesma.
export function currentTriage(conversation, triageMap) {
  const entry = triageMap?.[String(conversation.id)];
  if (!entry || !TRIAGE_CATEGORIES.includes(entry.category)) return null;
  const at = conversation.last_message_at || conversation.start_at || '';
  return entry.at === at ? entry.category : null;
}

export function filterConversations(conversations, filters = {}, ctx = {}) {
  const { query = '', onlyUnread = false, onlyAwaiting = false, category = '' } = filters;
  const { currentUserId, dismissed = {}, triage = {}, threads = {} } = ctx;
  return conversations.filter((c) => {
    if (onlyUnread && c.workflow_state !== 'unread') return false;
    if (!matchesSearch(c, query)) return false;
    const cat = currentTriage(c, triage);
    if (category && cat !== category) return false;
    if (
      onlyAwaiting &&
      !isAwaitingReply(c, {
        currentUserId,
        dismissedAt: dismissed[String(c.id)],
        triageCategory: cat,
        threadMessages: threads[String(c.id)],
      })
    ) {
      return false;
    }
    return true;
  });
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Atividades do curso cujo nome aparece no texto (assunto + thread).
export function findMentionedAssignments(text, assignments = [], { max = 3 } = {}) {
  const haystack = normalizeText(text).replace(/\s+/g, ' ');
  const found = [];
  for (const a of assignments) {
    const name = normalizeText(a?.name).replace(/\s+/g, ' ').trim();
    if (name.replace(/[^a-z0-9]/g, '').length < 4) continue;
    const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(name)}(?:$|[^a-z0-9])`);
    if (pattern.test(haystack)) found.push(a);
  }
  // Nome mais longo primeiro ("Trabalho 2 - Parte B" antes de "Trabalho 2").
  found.sort((a, b) => String(b.name).length - String(a.name).length);
  return found.slice(0, max);
}

// Lê a resposta da triagem: uma linha "id: categoria" por conversa. Ignora
// ids que não foram pedidos e categorias desconhecidas.
export function parseTriageResponse(text, requestedIds = []) {
  const allowed = new Set(requestedIds.map(String));
  const result = {};
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const cleaned = line.replace(/[*`]/g, '');
    const match = cleaned.match(/(\d+)\s*[:=\-–—]\s*([a-zA-ZÀ-ú]+)/);
    if (!match) continue;
    const id = match[1];
    const category = normalizeText(match[2]);
    if (allowed.has(id) && TRIAGE_CATEGORIES.includes(category)) result[id] = category;
  }
  return result;
}

// Troca {variavel} pelos valores conhecidos; desconhecidas ficam como estão.
export function applyTemplateVariables(text, vars = {}) {
  return String(text ?? '').replace(/\{(\w+)\}/g, (whole, key) => {
    const value = Object.hasOwn(vars, key) ? vars[key] : undefined;
    return value == null || value === '' ? whole : String(value);
  });
}

export function firstName(name) {
  return String(name ?? '').trim().split(/\s+/)[0] || '';
}

// Variáveis conhecidas ao responder: o curso e, com uma pessoa só, o nome dela.
export function replyTemplateVars(conversation, currentUserId) {
  const participants = conversation.participants || [];
  let other = null;
  if (Array.isArray(conversation.audience)) {
    if (conversation.audience.length === 1) {
      other = participants.find((p) => String(p.id) === String(conversation.audience[0])) ?? null;
    }
  } else if (currentUserId != null) {
    const others = participants.filter((p) => String(p.id) !== String(currentUserId));
    if (others.length === 1) other = others[0];
  }
  return {
    curso: conversation.context_name,
    aluno: other ? firstName(other.name) : undefined,
  };
}

// Texto da thread para a IA: mais antiga primeiro, limitado.
export function threadToText(messages = [], participants = [], currentUserId, { maxMessages = 40, maxChars = 1500 } = {}) {
  const byId = new Map(participants.map((p) => [String(p.id), p.name]));
  return [...messages]
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .slice(-maxMessages)
    .map((m) => {
      const who = String(m.author_id) === String(currentUserId) ? 'Eu' : byId.get(String(m.author_id)) || 'Participante';
      return `${who}: ${String(m.body ?? '').slice(0, maxChars)}`;
    })
    .join('\n\n');
}

// Executa `fn` para cada item, `limit` por vez; devolve quantos falharam.
export async function runLimited(items, limit, fn) {
  let failed = 0;
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const item = items[index++];
      try {
        await fn(item);
      } catch {
        failed += 1;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return failed;
}

// Grupos na ordem salva (chaves "other" ou id do curso); os que não estão na
// ordem salva (curso novo) mantêm a ordem original, depois dos ordenados.
export function orderByKeys(items, order = [], keyOf) {
  const position = new Map(order.map((key, i) => [String(key), i]));
  return items
    .map((item, index) => ({ item, index, pos: position.get(String(keyOf(item))) }))
    .sort((a, b) => {
      const pa = a.pos ?? Infinity;
      const pb = b.pos ?? Infinity;
      return pa === pb ? a.index - b.index : pa - pb;
    })
    .map((entry) => entry.item);
}

// Move `fromKey` para a posição de `toKey` (antes dele se veio de baixo,
// depois se veio de cima), devolvendo a nova lista de chaves.
export function moveKey(keys, fromKey, toKey) {
  const from = keys.indexOf(fromKey);
  const to = keys.indexOf(toKey);
  if (from < 0 || to < 0 || from === to) return keys;
  const next = [...keys];
  next.splice(from, 1);
  next.splice(to, 0, fromKey);
  return next;
}

// Curso a que a conversa pertence, só quando dá para saber: `context_code`
// `course_<id>`, ou `audience_contexts.courses` com um único curso. Com vários
// (o Canvas lista todos os cursos que os participantes têm em comum), null —
// melhor não ligar a um curso do que ligar ao errado.
export function conversationCourseId(conversation) {
  const match = /^course_(\d+)$/.exec(String(conversation?.context_code ?? ''));
  if (match) return match[1];
  const ids = Object.keys(conversation?.audience_contexts?.courses || {});
  return ids.length === 1 ? ids[0] : null;
}
