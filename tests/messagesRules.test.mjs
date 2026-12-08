import test from 'node:test';
import assert from 'node:assert/strict';
import { conversationUpdatePlan, resolveRecipients } from '../src/lib/messagesRules.js';
import { patchConversation, removeConversation } from '../src/lib/query/messageListOps.js';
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
  const r = resolveRecipients([1, '1', 2], ['1', '2', '3']);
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
