import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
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
