// Regras puras das rotas de mensagens (sem rede nem Next): testáveis com
// `node --test` e compartilhadas pelas rotas, para a decisão de permissão
// e a validação de destinatários não ficarem espalhadas.

// O que o PUT /api/canvas/conversations/[id] vai fazer, a partir do corpo.
// Desarquivar e arquivar exigem poder enviar mensagens; só favoritar basta
// poder ver. `{ archived: false }` vence `starred` para que combinar os dois
// campos nunca rebaixe a permissão exigida.
export function conversationUpdatePlan(body) {
  if (body?.archived === false) {
    // O Canvas não guarda o estado de antes de arquivar; o cliente informa e,
    // sem informação, a conversa volta como não lida (nunca marcada como lida).
    const workflowState = body.workflowState === 'read' ? 'read' : 'unread';
    return { kind: 'unarchive', permission: 'sendMessages', workflowState };
  }
  if (typeof body?.starred === 'boolean') {
    return { kind: 'star', starred: body.starred, permission: 'viewMessages' };
  }
  return { kind: 'archive', permission: 'sendMessages' };
}

// Valida `recipients` do POST /messages contra os ids que o Canvas permite a
// este usuário no curso (nunca confia no cliente). Devolve os ids únicos como
// string ou o status HTTP e a mensagem do erro.
export function resolveRecipients(requested, allowedIds) {
  if (!Array.isArray(requested) || requested.length === 0) {
    return { ok: false, status: 400, error: 'Escolha ao menos um destinatário.' };
  }
  const ids = [...new Set(requested.map(String))];
  const allowed = allowedIds instanceof Set ? allowedIds : new Set(allowedIds);
  if (ids.some((id) => !allowed.has(id))) {
    return { ok: false, status: 403, error: 'Destinatário não permitido neste curso.' };
  }
  return { ok: true, ids };
}
