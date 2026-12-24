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
  // Lida/não lida: só reorganiza a própria caixa, como a estrela.
  if (body?.workflowState === 'read' || body?.workflowState === 'unread') {
    return { kind: 'mark', workflowState: body.workflowState, permission: 'viewMessages' };
  }
  return { kind: 'archive', permission: 'sendMessages' };
}

// Ação em lote (`PUT /api/canvas/conversations`): uma chamada ao Canvas para
// todas as conversas, em vez de uma por conversa. Lida/não lida exige só
// `viewMessages`; arquivar, `sendMessages` (como na rota de uma conversa).
export const BATCH_MAX_CONVERSATIONS = 500;
const BATCH_EVENTS = {
  read: { event: 'mark_as_read', permission: 'viewMessages' },
  unread: { event: 'mark_as_unread', permission: 'viewMessages' },
  archive: { event: 'archive', permission: 'sendMessages' },
};

export function conversationBatchPlan(body) {
  const action = BATCH_EVENTS[body?.action];
  if (!action) return { ok: false, error: 'Ação em lote inválida.' };
  const ids = Array.isArray(body?.ids) ? [...new Set(body.ids.map((id) => String(id)))] : [];
  if (ids.length === 0) return { ok: false, error: 'Escolha ao menos uma conversa.' };
  if (ids.length > BATCH_MAX_CONVERSATIONS) {
    return { ok: false, error: `No máximo ${BATCH_MAX_CONVERSATIONS} conversas por vez.` };
  }
  if (ids.some((id) => !/^\d+$/.test(id))) return { ok: false, error: 'Conversa inválida.' };
  return { ok: true, ids, event: action.event, permission: action.permission };
}

// Valida `recipients` do POST /messages contra os ids que o Canvas permite a
// este usuário no curso (nunca confia no cliente). Devolve os ids únicos como
// string ou o status HTTP e a mensagem do erro.
export function resolveRecipients(requested, allowedIds) {
  if (!Array.isArray(requested) || requested.length === 0) {
    return { ok: false, status: 400, error: 'Escolha ao menos um destinatário.' };
  }
  const ids = [...new Set(requested.map(String))];
  const allowed = new Set(Array.from(allowedIds || [], String));
  if (ids.some((id) => !allowed.has(id))) {
    return { ok: false, status: 403, error: 'Destinatário não permitido neste curso.' };
  }
  return { ok: true, ids };
}

// Envio do professor a um recorte da turma (specs/capabilities/messages-ai-assist.md):
// `audience` = { kind: 'missing'|'below', assignmentId, minScore? }. Valida o
// formato; o servidor busca as entregas e escolhe os alunos com selectStudentsBySubmission.
export function parseAudience(audience) {
  if (audience == null) return { ok: true, audience: null };
  if (typeof audience !== 'object') return { ok: false, error: 'Recorte de destinatários inválido.' };
  const assignmentId = String(audience.assignmentId ?? '');
  if (!/^\d+$/.test(assignmentId)) return { ok: false, error: 'Escolha a atividade.' };
  if (audience.kind === 'missing') return { ok: true, audience: { kind: 'missing', assignmentId } };
  if (audience.kind === 'below') {
    const raw = audience.minScore;
    const minScore =
      typeof raw === 'number'
        ? raw
        : typeof raw === 'string' && raw.trim() !== ''
          ? Number(raw)
          : NaN;
    if (!Number.isFinite(minScore)) return { ok: false, error: 'Informe a nota mínima.' };
    return { ok: true, audience: { kind: 'below', assignmentId, minScore } };
  }
  return { ok: false, error: 'Recorte de destinatários inválido.' };
}

// Alunos ativos (`students`) cuja entrega na atividade cai no recorte.
// Sem entrega: nenhum registro, ou sem `submitted_at` e `unsubmitted` ou `missing`
// (com zero automático o Canvas deixa a entrega faltante como `graded`).
// Nota abaixo: `score` numérico menor que `minScore` (sem nota não entra).
// Dispensado (`excused`) nunca entra: o Canvas o guarda como `unsubmitted`.
export function selectStudentsBySubmission(students, submissions, audience) {
  const byUser = new Map((submissions || []).map((s) => [String(s.user_id), s]));
  return (students || []).filter((student) => {
    const sub = byUser.get(String(student.id));
    if (sub?.excused) return false;
    if (audience.kind === 'missing') {
      return !sub || (!sub.submitted_at && (sub.workflow_state === 'unsubmitted' || Boolean(sub.missing)));
    }
    return typeof sub?.score === 'number' && sub.score < audience.minScore;
  });
}
