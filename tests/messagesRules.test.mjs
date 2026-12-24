import test from 'node:test';
import assert from 'node:assert/strict';
import { conversationUpdatePlan, resolveRecipients } from '../src/lib/messagesRules.js';
import { patchConversation, removeConversation, setFavoriteCourse } from '../src/lib/query/messageListOps.js';
import { canAny } from '../src/lib/roles/permissions.js';

test('PUT sem corpo arquiva e exige sendMessages', () => {
  assert.deepEqual(conversationUpdatePlan(null), { kind: 'archive', permission: 'sendMessages' });
  assert.deepEqual(conversationUpdatePlan({}), { kind: 'archive', permission: 'sendMessages' });
});

test('PUT com starred só favorita e basta viewMessages', () => {
  assert.deepEqual(conversationUpdatePlan({ starred: true }), {
    kind: 'star',
    starred: true,
    permission: 'viewMessages',
  });
  assert.equal(conversationUpdatePlan({ starred: false }).starred, false);
  // valor que não é booleano não vira favoritar
  assert.equal(conversationUpdatePlan({ starred: 'true' }).kind, 'archive');
});

test('desarquivar exige sendMessages mesmo combinado com starred', () => {
  const plan = conversationUpdatePlan({ archived: false, starred: true });
  assert.equal(plan.kind, 'unarchive');
  assert.equal(plan.permission, 'sendMessages');
});

test('desarquivar nunca marca como lida sem o cliente dizer que estava lida', () => {
  assert.equal(conversationUpdatePlan({ archived: false }).workflowState, 'unread');
  assert.equal(conversationUpdatePlan({ archived: false, workflowState: 'qualquer' }).workflowState, 'unread');
  assert.equal(conversationUpdatePlan({ archived: false, workflowState: 'read' }).workflowState, 'read');
});

test('observador e designer não conseguem arquivar nem desarquivar, mas o aluno sim', () => {
  const unarchive = conversationUpdatePlan({ archived: false }).permission;
  for (const role of ['observer', 'designer']) {
    assert.equal(canAny([role], unarchive, { enabled: true }), false);
  }
  assert.equal(canAny(['student'], unarchive, { enabled: true }), true);
  assert.equal(canAny(['student'], conversationUpdatePlan({ starred: true }).permission, { enabled: true }), true);
});

test('recipients: vazio ou não-lista dá 400', () => {
  assert.equal(resolveRecipients([], new Set(['1'])).status, 400);
  assert.equal(resolveRecipients(undefined, new Set(['1'])).status, 400);
  assert.equal(resolveRecipients('1', new Set(['1'])).status, 400);
});

test('recipients: id fora da lista permitida dá 403', () => {
  const r = resolveRecipients(['1', '999'], new Set(['1', '2']));
  assert.equal(r.ok, false);
  assert.equal(r.status, 403);
});

test('recipients: aceita número ou string e remove duplicados', () => {
  const r = resolveRecipients([1, '1', 2], [1, '2', 3]);
  assert.deepEqual(r, { ok: true, ids: ['1', '2'] });
});

test('patchConversation altera só a conversa certa e não muta o original', () => {
  const prev = { loadError: null, conversations: [{ id: 1, starred: false }, { id: 2, starred: false }] };
  const next = patchConversation(prev, 2, { starred: true });
  assert.deepEqual(next.conversations, [{ id: 1, starred: false }, { id: 2, starred: true }]);
  assert.equal(prev.conversations[1].starred, false);
  assert.equal(next.loadError, null);
});

test('removeConversation tira só a conversa indicada e tolera cache vazio', () => {
  const prev = { conversations: [{ id: 1 }, { id: 2 }] };
  assert.deepEqual(removeConversation(prev, 1).conversations, [{ id: 2 }]);
  assert.equal(removeConversation(undefined, 1), undefined);
  assert.deepEqual(patchConversation({ truncated: true }, 1, { starred: true }), { truncated: true });
});

test('favoritar/desfavoritar ajusta os cursos da caixa de Mensagens já', () => {
  const prev = { courses: [{ id: 1, workflow_state: 'available' }], conversations: [{ id: 9 }] };
  const added = setFavoriteCourse(prev, { id: 2, workflow_state: 'available' }, true);
  assert.deepEqual(added.courses.map((c) => c.id), [1, 2]);
  assert.equal(added.conversations, prev.conversations);
  // Curso não publicado não vira grupo (a rota também só traz publicados).
  assert.deepEqual(setFavoriteCourse(prev, { id: 3, workflow_state: 'unpublished' }, true).courses.map((c) => c.id), [1]);
  assert.deepEqual(setFavoriteCourse(prev, { id: 1 }, false).courses, []);
  assert.equal(setFavoriteCourse(undefined, { id: 1 }, true), undefined);
});

test('contagem cortada: só cursos no fim do que foi lido ou zerados ficam como parciais', async () => {
  const { possiblyUndercountedCourses, countMessagesByCourse } = await import('../src/lib/messageGrouping.js');
  const conv = (courseId) => ({ audience_contexts: { courses: { [courseId]: [] } } });
  const conversations = [conv(1), conv(1), conv(2), conv(1)];
  const counts = countMessagesByCourse(conversations, [1, 2, 3]);
  const partial = possiblyUndercountedCourses(conversations, counts, 2);
  assert.deepEqual([...partial].sort(), ['1', '2', '3']);
  assert.deepEqual([...possiblyUndercountedCourses(conversations, counts, 1)].sort(), ['1', '3']);
});

test('parseAudience rejeita minScore vazio, null ou booleano', async () => {
  const { parseAudience } = await import('../src/lib/messagesRules.js');
  assert.equal(parseAudience({ kind: 'below', assignmentId: '10', minScore: '' }).ok, false);
  assert.equal(parseAudience({ kind: 'below', assignmentId: '10', minScore: '   ' }).ok, false);
  assert.equal(parseAudience({ kind: 'below', assignmentId: '10', minScore: null }).ok, false);
  assert.equal(parseAudience({ kind: 'below', assignmentId: '10', minScore: false }).ok, false);
  assert.deepEqual(parseAudience({ kind: 'below', assignmentId: '10', minScore: 6 }), {
    ok: true,
    audience: { kind: 'below', assignmentId: '10', minScore: 6 },
  });
  assert.deepEqual(parseAudience({ kind: 'below', assignmentId: '10', minScore: '7.5' }), {
    ok: true,
    audience: { kind: 'below', assignmentId: '10', minScore: 7.5 },
  });
});
