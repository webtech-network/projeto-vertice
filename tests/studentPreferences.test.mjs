import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderSectionsByTabs } from '../src/lib/studentOverview.js';
import { sanitizeMissedMap, toggleInMissedMap } from '../src/lib/missedAssignmentsMap.js';
import { clearUserScopedPreferences, USER_SCOPED_PREFERENCE_KEYS } from '../src/lib/userLocalPreferences.js';

const SECTIONS = [
  { id: 'atividades', tab: 'atividades' },
  { id: 'notas', tab: 'notas-aluno' },
  { id: 'mensagens', tab: 'mensagens' },
  { id: 'arquivos', tab: 'arquivos' },
  { id: 'anotacoes', tab: 'notas' },
];
const ids = (list) => list.map((s) => s.id);

test('atalhos seguem a ordem das abas salva', () => {
  const order = ['notas', 'notas-aluno', 'atividades', 'mensagens', 'arquivos'];
  assert.deepEqual(ids(orderSectionsByTabs(SECTIONS, order)), ['anotacoes', 'notas', 'atividades', 'mensagens', 'arquivos']);
});

test('ordem antiga ou com abas de professor não some nem duplica atalho', () => {
  // Sem `notas-aluno` (ordem antiga), com aba de professor e repetida.
  const order = ['alunos', 'mensagens', 'notas', 'mensagens'];
  assert.deepEqual(ids(orderSectionsByTabs(SECTIONS, order)), ['mensagens', 'anotacoes', 'atividades', 'notas', 'arquivos']);
  assert.deepEqual(ids(orderSectionsByTabs(SECTIONS, [])), ids(SECTIONS));
  assert.deepEqual(ids(orderSectionsByTabs(SECTIONS)), ids(SECTIONS));
});

test('sanitizeMissedMap descarta entradas inválidas e normaliza ids', () => {
  assert.deepEqual(sanitizeMissedMap(null), {});
  assert.deepEqual(sanitizeMissedMap([1, 2]), {});
  assert.deepEqual(sanitizeMissedMap({ 10: [1, '1', 2, '', null, 'abc'], 11: 'x', 12: [], abc: [1] }), { 10: ['1', '2'] });
  const protoInput = JSON.parse('{"__proto__":["1"],"10":["5"]}');
  const clean = sanitizeMissedMap(protoInput);
  assert.deepEqual(clean, { 10: ['5'] });
  assert.equal(Object.getPrototypeOf(clean), Object.prototype);
});

test('toggleInMissedMap marca e desmarca sem mexer nos outros cursos', () => {
  let map = { 10: ['1'] };
  map = toggleInMissedMap(map, 20, 5);
  assert.deepEqual(map, { 10: ['1'], 20: ['5'] });
  map = toggleInMissedMap(map, '10', '1');
  assert.deepEqual(map, { 20: ['5'] });
  assert.deepEqual(toggleInMissedMap(map, 20, 5), {});
});

test('logout apaga só as preferências que são dados da conta', () => {
  const data = new Map([
    ['vertice:missed-assignments', '{"10":["1"]}'],
    ['vertice:student-grade-selections', '{}'],
    ['vertice:active-view-role-by-course', '{}'],
    ['vertice:theme', 'dark'],
  ]);
  const storage = { removeItem: (k) => data.delete(k) };
  clearUserScopedPreferences(storage);
  assert.deepEqual([...data.keys()], ['vertice:theme']);
  assert.equal(USER_SCOPED_PREFERENCE_KEYS.length, 6);
  // Sem storage (servidor) não quebra.
  clearUserScopedPreferences(undefined);
});
