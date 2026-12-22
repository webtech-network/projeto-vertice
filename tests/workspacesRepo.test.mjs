import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  attachCourseLinks,
  BASE_WORKSPACE_ID,
  normalizeWorkspaceTargets,
  diffWorkspaceTargets,
} from '../src/lib/workspaces/workspaceLinks.js';

test('normalizeWorkspaceTargets remove base, nulos e duplicados mantendo a ordem', () => {
  assert.deepEqual(
    normalizeWorkspaceTargets([BASE_WORKSPACE_ID, 'ws-1', null, '', 'ws-2', 'ws-1']),
    ['ws-1', 'ws-2'],
  );
  assert.deepEqual(normalizeWorkspaceTargets(undefined), []);
});

test('diffWorkspaceTargets calcula vínculos múltiplos sem remover os mantidos', () => {
  const { target, toDetach, toAttach } = diffWorkspaceTargets(
    ['ws-1', 'ws-2'],
    ['ws-2', 'ws-3', BASE_WORKSPACE_ID],
  );
  assert.deepEqual(target, ['ws-2', 'ws-3']);
  assert.deepEqual(toDetach, ['ws-1']);
  assert.deepEqual(toAttach, ['ws-3']);
});

test('diffWorkspaceTargets permite adicionar novo workspace preservando os anteriores', () => {
  const { target, toDetach, toAttach } = diffWorkspaceTargets(['ws-1'], ['ws-1', 'ws-2', 'ws-3']);
  assert.deepEqual(target, ['ws-1', 'ws-2', 'ws-3']);
  assert.deepEqual(toDetach, []);
  assert.deepEqual(toAttach, ['ws-2', 'ws-3']);
});

test('diffWorkspaceTargets desvincula tudo quando destino fica vazio ou só base', () => {
  const { target, toDetach, toAttach } = diffWorkspaceTargets(['ws-1', 'ws-2'], [BASE_WORKSPACE_ID]);
  assert.deepEqual(target, []);
  assert.deepEqual(toDetach, ['ws-1', 'ws-2']);
  assert.deepEqual(toAttach, []);
});

function fakeSupabase(errors) {
  const calls = [];
  const upsert = async (rows, options) => {
    calls.push({ rows, onConflict: options.onConflict });
    return { error: errors.shift() ?? null };
  };
  return { calls, from: () => ({ upsert }) };
}
const linkRows = [
  { course_id: '1', workspace_id: 'a' },
  { course_id: '1', workspace_id: 'b' },
];

test('attachCourseLinks grava vários workspaces por curso com a migração 22', async () => {
  const supabase = fakeSupabase([]);
  await attachCourseLinks(supabase, linkRows);
  assert.deepEqual(supabase.calls, [{ rows: linkRows, onConflict: 'user_id,course_id,workspace_id' }]);
});

test('attachCourseLinks usa a chave antiga em banco sem a migração 22', async () => {
  const supabase = fakeSupabase([{ code: '42P10' }]);
  await attachCourseLinks(supabase, linkRows);
  assert.deepEqual(supabase.calls[1], { rows: [linkRows[1]], onConflict: 'user_id,course_id' });
});

test('attachCourseLinks repassa outros erros sem tentar de novo', async () => {
  const supabase = fakeSupabase([{ code: '42501' }]);
  await assert.rejects(attachCourseLinks(supabase, linkRows), { code: '42501' });
  assert.equal(supabase.calls.length, 1);
});
