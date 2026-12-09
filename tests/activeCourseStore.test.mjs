import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearActiveCourseId,
  getActiveCourseId,
  setActiveCourseId,
} from '../src/lib/activeCourseStore.js';

test('registra o curso aberto como string e limpa ao desmontar', () => {
  setActiveCourseId(10);
  assert.equal(getActiveCourseId(), '10');
  clearActiveCourseId(10);
  assert.equal(getActiveCourseId(), null);
});

test('o curso anterior desmontando depois não apaga o curso recém-aberto', () => {
  setActiveCourseId(10);
  setActiveCourseId(11); // abriu outro curso na lista
  clearActiveCourseId(10); // o anterior desmonta depois
  assert.equal(getActiveCourseId(), '11');
  clearActiveCourseId(11);
});
