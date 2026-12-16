import test from 'node:test';
import assert from 'node:assert/strict';
import { rememberReadState, recallReadState, forgetReadState } from '../src/lib/archivedReadState.js';

function withMockStorage(fn) {
  const store = new Map();
  const prevWindow = globalThis.window;
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  };
  try {
    fn(store);
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
}

test('archivedReadState isola estado entre usuários diferentes no mesmo navegador', () => {
  withMockStorage(() => {
    rememberReadState(999, 'read', 'user-a');
    assert.equal(recallReadState(999, 'user-a'), 'read');
    // Usuário B nunca leu a conversa 999: deve voltar como unread
    assert.equal(recallReadState(999, 'user-b'), 'unread');

    forgetReadState(999, 'user-a');
    assert.equal(recallReadState(999, 'user-a'), 'unread');
  });
});

test('archivedReadState preserva ordem LRU mesmo com IDs numéricos acima de 500 entradas', () => {
  withMockStorage(() => {
    // Insere IDs 1000..1499 (500 entradas)
    for (let id = 1000; id < 1500; id++) {
      rememberReadState(id, 'read', 'u1');
    }
    // Insere um ID numericamente MENOR (5) mais recentemente: não pode ser descartado pelo LRU
    rememberReadState(5, 'read', 'u1');
    assert.equal(recallReadState(5, 'u1'), 'read');
    // O mais antigo (1000) deve ter sido descartado
    assert.equal(recallReadState(1000, 'u1'), 'unread');
  });
});
