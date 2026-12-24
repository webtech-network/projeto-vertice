import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTemplateVariables,
  conversationCourseId,
  currentTriage,
  filterConversations,
  findMentionedAssignments,
  isAwaitingReply,
  matchesSearch,
  moveKey,
  orderByKeys,
  parseTriageResponse,
  replyTemplateVars,
  runLimited,
  threadToText,
} from '../src/lib/messageInsights.js';
import {
  conversationUpdatePlan,
  parseAudience,
  selectStudentsBySubmission,
} from '../src/lib/messagesRules.js';
import {
  addTemplate,
  dismissAwaiting,
  MAX_TEMPLATES,
  removeTemplate,
  sanitizeMessagePreferences,
} from '../src/lib/messagePreferencesMap.js';
import { sanitizeDraftMap, sanitizeTriageMap } from '../src/lib/messageLocalStores.js';
import { USER_SCOPED_PREFERENCE_KEYS } from '../src/lib/userLocalPreferences.js';

const ME = 1;
const conv = (over = {}) => ({
  id: 10,
  subject: 'Trabalho prático',
  last_message: 'Professor, posso entregar amanhã?',
  last_message_at: '2026-12-10T10:00:00Z',
  workflow_state: 'unread',
  properties: [],
  audience: [2],
  participants: [
    { id: 1, name: 'Eu Mesmo' },
    { id: 2, name: 'Ana Souza' },
  ],
  ...over,
});

test('busca ignora acentos e maiúsculas e exige todos os termos', () => {
  assert.equal(matchesSearch(conv(), 'PRATICO ana'), true);
  assert.equal(matchesSearch(conv(), 'pratico bruno'), false);
  assert.equal(matchesSearch(conv(), '   '), true);
});

test('aguardando resposta: conversa pequena com pergunta', () => {
  assert.equal(isAwaitingReply(conv(), { currentUserId: ME }), true);
});

test('aguardando resposta: última mensagem minha, arquivada ou turma grande não contam', () => {
  assert.equal(isAwaitingReply(conv({ properties: ['last_author'] }), { currentUserId: ME }), false);
  assert.equal(isAwaitingReply(conv({ workflow_state: 'archived' }), { currentUserId: ME }), false);
  assert.equal(isAwaitingReply(conv({ audience: [2, 3, 4, 5, 6, 7] }), { currentUserId: ME }), false);
  assert.equal(isAwaitingReply(conv({ audience: [2, 3, 4, 5, 6] }), { currentUserId: ME }), true);
});

test('aguardando resposta: aviso sem pergunta só conta se eu já escrevi', () => {
  const aviso = conv({ last_message: 'A prova foi adiada para sexta.' });
  assert.equal(isAwaitingReply(aviso, { currentUserId: ME }), false);
  assert.equal(isAwaitingReply({ ...aviso, last_authored_message_at: '2026-12-01T00:00:00Z' }, { currentUserId: ME }), true);
  assert.equal(
    isAwaitingReply(aviso, { currentUserId: ME, threadMessages: [{ author_id: 1, body: 'oi' }] }),
    true,
  );
});

test('aguardando resposta: sem audience usa participantes menos eu', () => {
  assert.equal(isAwaitingReply(conv({ audience: undefined }), { currentUserId: ME }), true);
});

test('aguardando resposta: triagem prevalece e dispensa vale até mensagem nova', () => {
  const aviso = conv({ last_message: 'Sem pergunta.' });
  assert.equal(isAwaitingReply(aviso, { currentUserId: ME, triageCategory: 'pedido' }), true);
  assert.equal(isAwaitingReply(conv(), { currentUserId: ME, triageCategory: 'aviso' }), false);
  assert.equal(isAwaitingReply(conv(), { currentUserId: ME, dismissedAt: '2026-12-10T10:00:00Z' }), false);
  assert.equal(isAwaitingReply(conv(), { currentUserId: ME, dismissedAt: '2026-12-01T10:00:00Z' }), true);
});

test('triagem só vale para a mesma última mensagem', () => {
  const map = { 10: { category: 'duvida', at: '2026-12-10T10:00:00Z' } };
  assert.equal(currentTriage(conv(), map), 'duvida');
  assert.equal(currentTriage(conv({ last_message_at: '2026-12-11T00:00:00Z' }), map), null);
});

test('filtros combinados', () => {
  const list = [
    conv(),
    conv({ id: 11, workflow_state: 'read', subject: 'Aviso', last_message: 'Nada a fazer.' }),
    conv({ id: 12, properties: ['last_author'] }),
  ];
  assert.deepEqual(filterConversations(list, { onlyUnread: true }, { currentUserId: ME }).map((c) => c.id), [10, 12]);
  assert.deepEqual(filterConversations(list, { onlyAwaiting: true }, { currentUserId: ME }).map((c) => c.id), [10]);
  assert.deepEqual(filterConversations(list, { query: 'aviso' }, { currentUserId: ME }).map((c) => c.id), [11]);
  const triage = { 11: { category: 'aviso', at: '2026-12-10T10:00:00Z' } };
  assert.deepEqual(filterConversations(list, { category: 'aviso' }, { currentUserId: ME, triage }).map((c) => c.id), [11]);
});

test('atividades citadas: sem acento, nome longo primeiro, ignora nomes curtos', () => {
  const assignments = [
    { id: 1, name: 'Trabalho 2' },
    { id: 2, name: 'Trabalho 2 - Parte B' },
    { id: 3, name: 'TP' },
    { id: 4, name: 'Prova Prática' },
  ];
  const found = findMentionedAssignments('Dúvida no trabalho 2 - parte b e na prova pratica', assignments);
  assert.deepEqual(found.map((a) => a.id), [2, 4, 1]);
  assert.deepEqual(findMentionedAssignments('sobre o TP', assignments), []);
});

test('resposta da triagem: só ids pedidos e categorias conhecidas', () => {
  const parsed = parseTriageResponse('10: duvida\n11 - Aviso\n12: urgente\n99: pedido\nlixo', ['10', '11', '12']);
  assert.deepEqual(parsed, { 10: 'duvida', 11: 'aviso' });
});

test('variáveis de modelo: desconhecidas ficam', () => {
  assert.equal(applyTemplateVariables('Oi {aluno}, {curso} {x}', { aluno: 'Ana', curso: '' }), 'Oi Ana, {curso} {x}');
});

test('texto da thread para a IA: mais antiga primeiro, "Eu" para mim', () => {
  const text = threadToText(
    [
      { author_id: 2, body: 'segunda', created_at: '2026-12-02' },
      { author_id: 1, body: 'primeira', created_at: '2026-12-01' },
    ],
    [{ id: 2, name: 'Ana' }],
    1,
  );
  assert.equal(text, 'Eu: primeira\n\nAna: segunda');
});

test('runLimited conta falhas sem parar', async () => {
  const seen = [];
  const failed = await runLimited([1, 2, 3, 4, 5], 2, async (n) => {
    seen.push(n);
    if (n % 2 === 0) throw new Error('x');
  });
  assert.equal(failed, 2);
  assert.deepEqual(seen.sort(), [1, 2, 3, 4, 5]);
});

test('PUT de conversa: lida/não lida exige só viewMessages; desarquivar vence', () => {
  assert.deepEqual(conversationUpdatePlan({ workflowState: 'read' }), {
    kind: 'mark',
    workflowState: 'read',
    permission: 'viewMessages',
  });
  assert.equal(conversationUpdatePlan({ archived: false, workflowState: 'read' }).kind, 'unarchive');
  assert.equal(conversationUpdatePlan({ workflowState: 'archived' }).kind, 'archive');
});

test('recorte de destinatários: validação e seleção por entrega', () => {
  assert.deepEqual(parseAudience(undefined), { ok: true, audience: null });
  assert.equal(parseAudience({ kind: 'missing' }).ok, false);
  assert.equal(parseAudience({ kind: 'below', assignmentId: '5' }).ok, false);
  assert.equal(parseAudience({ kind: 'outro', assignmentId: '5' }).ok, false);
  const students = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
  const subs = [
    { user_id: 1, workflow_state: 'unsubmitted', submitted_at: null, score: null },
    { user_id: 2, workflow_state: 'graded', submitted_at: '2026-12-01', score: 4 },
    { user_id: 3, workflow_state: 'graded', submitted_at: '2026-12-01', score: 9 },
    { user_id: 5, workflow_state: 'unsubmitted', submitted_at: null, score: null, excused: true },
    { user_id: 6, workflow_state: 'graded', submitted_at: null, score: 0, excused: true },
  ];
  students.push({ id: 5 }, { id: 6 });
  const missing = parseAudience({ kind: 'missing', assignmentId: 5 }).audience;
  assert.deepEqual(selectStudentsBySubmission(students, subs, missing).map((s) => s.id), [1, 4]);
  const below = parseAudience({ kind: 'below', assignmentId: '5', minScore: '6' }).audience;
  assert.deepEqual(selectStudentsBySubmission(students, subs, below).map((s) => s.id), [2]);
});

test('preferências de mensagens: saneamento, dispensa e modelos', () => {
  assert.deepEqual(sanitizeMessagePreferences(null), { dismissedAwaiting: {}, templates: [], groupOrder: [] });
  assert.deepEqual(sanitizeMessagePreferences({ groupOrder: ['10', 'other', 'x', '10', 7] }).groupOrder, ['10', 'other', '7']);
  const clean = sanitizeMessagePreferences({
    dismissedAwaiting: { 10: 'a', x: 'b', 11: 3 },
    templates: [{ id: 't1', name: ' Prazo ', body: 'texto' }, { id: 't1', name: 'dup', body: 'x' }, { id: 't2', name: '', body: 'x' }],
  });
  assert.deepEqual(clean, {
    dismissedAwaiting: { 10: 'a' },
    templates: [{ id: 't1', name: 'Prazo', body: 'texto' }],
    groupOrder: [],
  });
  assert.equal(dismissAwaiting(clean, 12, 'z').dismissedAwaiting['12'], 'z');
  assert.deepEqual(removeTemplate(clean, 't1').templates, []);
  let full = { templates: [] };
  for (let i = 0; i < MAX_TEMPLATES; i++) full = addTemplate(full, { id: `t${i}`, name: `n${i}`, body: 'b' });
  assert.throws(() => addTemplate(full, { id: 'extra', name: 'n', body: 'b' }));
});

test('triagem e rascunhos locais: saneamento', () => {
  assert.deepEqual(sanitizeTriageMap({ 1: { category: 'duvida', at: 'x' }, 2: { category: 'nada', at: 'x' } }), {
    1: { category: 'duvida', at: 'x' },
  });
  const drafts = sanitizeDraftMap({ a: { body: 'oi', savedAt: 2 }, b: { body: '  ', savedAt: 3 }, c: null });
  assert.deepEqual(Object.keys(drafts), ['a']);
});

test('logout apaga preferências e dados locais de mensagens', () => {
  for (const key of ['vertice:message-preferences', 'vertice:message-triage', 'vertice:message-drafts']) {
    assert.ok(USER_SCOPED_PREFERENCE_KEYS.includes(key), key);
  }
});

test('ordem dos grupos: salva primeiro, novos depois na ordem original; mover', () => {
  const groups = [{ k: '1' }, { k: '2' }, { k: 'other' }, { k: '3' }];
  assert.deepEqual(orderByKeys(groups, ['other', '2'], (g) => g.k).map((g) => g.k), ['other', '2', '1', '3']);
  assert.deepEqual(orderByKeys(groups, [], (g) => g.k).map((g) => g.k), ['1', '2', 'other', '3']);
  assert.deepEqual(moveKey(['a', 'b', 'c'], 'c', 'a'), ['c', 'a', 'b']);
  assert.deepEqual(moveKey(['a', 'b', 'c'], 'a', 'c'), ['b', 'c', 'a']);
  assert.deepEqual(moveKey(['a', 'b'], 'x', 'a'), ['a', 'b']);
});

test('curso da conversa: context_code ou um único curso; vários = desconhecido', () => {
  assert.equal(conversationCourseId({ context_code: 'course_42', audience_contexts: { courses: { 1: [], 2: [] } } }), '42');
  assert.equal(conversationCourseId({ audience_contexts: { courses: { 7: [] } } }), '7');
  assert.equal(conversationCourseId({ audience_contexts: { courses: { 1: [], 2: [] } } }), null);
  assert.equal(conversationCourseId({ context_code: 'user_3' }), null);
});

test('lote: uma ação válida, ids únicos e numéricos, permissão por ação', async () => {
  const { conversationBatchPlan, BATCH_MAX_CONVERSATIONS } = await import('../src/lib/messagesRules.js');
  const read = conversationBatchPlan({ action: 'read', ids: [3, '3', 4] });
  assert.deepEqual(read, { ok: true, ids: ['3', '4'], event: 'mark_as_read', permission: 'viewMessages' });
  assert.equal(conversationBatchPlan({ action: 'unread', ids: [1] }).event, 'mark_as_unread');
  assert.equal(conversationBatchPlan({ action: 'archive', ids: [1] }).permission, 'sendMessages');
  assert.equal(conversationBatchPlan({ action: 'delete', ids: [1] }).ok, false);
  assert.equal(conversationBatchPlan({ action: 'read', ids: [] }).ok, false);
  assert.equal(conversationBatchPlan({ action: 'read', ids: ['1;x'] }).ok, false);
  const many = Array.from({ length: BATCH_MAX_CONVERSATIONS + 1 }, (_, i) => i + 1);
  assert.equal(conversationBatchPlan({ action: 'read', ids: many }).ok, false);
});

test('lote no cache: muda só quem precisa, numa passada', async () => {
  const { patchConversations, removeConversations } = await import('../src/lib/query/messageListOps.js');
  const prev = { conversations: [{ id: 1, workflow_state: 'unread' }, { id: 2, workflow_state: 'read' }, { id: 3, workflow_state: 'unread' }] };
  const next = patchConversations(prev, [1, 2], (c) => (c.workflow_state === 'read' ? null : { workflow_state: 'read' }));
  assert.deepEqual(next.conversations.map((c) => c.workflow_state), ['read', 'read', 'unread']);
  assert.equal(next.conversations[1], prev.conversations[1]);
  assert.equal(patchConversations(prev, [2], () => null), prev);
  assert.deepEqual(removeConversations(prev, [1, 3]).conversations.map((c) => c.id), [2]);
  assert.equal(removeConversations(prev, [9]), prev);
});

test('selectStudentsBySubmission: faltante com zero automático conta como não entregue', () => {
  const students = [{ id: 1 }, { id: 2 }, { id: 3 }];
  const subs = [
    { user_id: 1, workflow_state: 'graded', missing: true, submitted_at: null, score: 0 },
    { user_id: 2, workflow_state: 'graded', missing: false, submitted_at: null, score: 8 },
    { user_id: 3, workflow_state: 'graded', missing: true, submitted_at: '2026-12-01T10:00:00Z', score: 5 },
  ];
  const audience = { kind: 'missing', assignmentId: '9' };
  assert.deepEqual(selectStudentsBySubmission(students, subs, audience).map((s) => s.id), [1]);
});

test('replyTemplateVars: nome só em conversa com uma pessoa e respeita audience', () => {
  const participants = [{ id: 1, name: 'Eu' }, { id: 2, name: 'Ana Lima' }, { id: 3, name: 'Bia' }];
  const vars = replyTemplateVars({ context_name: 'BD', participants: participants.slice(0, 2) }, 1);
  assert.deepEqual(vars, { curso: 'BD', aluno: 'Ana' });
  assert.equal(replyTemplateVars({ participants }, 1).aluno, undefined);
  assert.equal(replyTemplateVars({ participants, audience: [3] }, 1).aluno, 'Bia');
  assert.equal(replyTemplateVars({ participants: participants.slice(0, 2) }, null).aluno, undefined);
});

test('applyTemplateVariables não resolve propriedades do Object.prototype', () => {
  assert.equal(applyTemplateVariables('obj {toString} {constructor} {aluno}', { aluno: 'Ana' }), 'obj {toString} {constructor} Ana');
});

test('findMentionedAssignments exige fronteira de palavra e parseTriageResponse aceita markdown', () => {
  const found = findMentionedAssignments('Sua aprovacao na Lista 10 saiu.', [
    { id: 1, name: 'Prova' },
    { id: 2, name: 'Lista 1' },
  ]);
  assert.deepEqual(found, []);
  const parsed = parseTriageResponse('**101**: duvida\n102 — **pedido**\n`103`: aviso', [101, 102, 103]);
  assert.deepEqual(parsed, { 101: 'duvida', 102: 'pedido', 103: 'aviso' });
});
