import { test } from 'node:test';
import assert from 'node:assert/strict';
import { messageWindowPath, openMessageWindow, takeMessageDraft } from '../src/lib/messageWindow.js';

function fakeWindow({ blocked = false, currentPath = 'blank' } = {}) {
  const store = new Map();
  const opened = { location: { pathname: currentPath, href: '' }, focus() {} };
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    },
    open: () => (blocked ? null : opened),
  };
  return { store, opened };
}

test('caminho da janela leva o curso quando conhecido', () => {
  assert.equal(messageWindowPath(7), '/mensagens/janela/7');
  assert.equal(messageWindowPath(7, 42), '/mensagens/janela/7?course=42');
});

test('abre a conversa e entrega o rascunho uma única vez', () => {
  const { opened } = fakeWindow();
  assert.equal(openMessageWindow(7, { courseId: 42, draft: 'Olá' }), 'opened');
  assert.equal(opened.location.href, '/mensagens/janela/7?course=42');
  assert.equal(takeMessageDraft(7), 'Olá');
  assert.equal(takeMessageDraft(7), null);
});

test('janela já aberta só recebe foco, sem recarregar nem guardar rascunho', () => {
  const { store, opened } = fakeWindow({ currentPath: '/mensagens/janela/7' });
  assert.equal(openMessageWindow(7, { draft: 'Olá' }), 'focused');
  assert.equal(opened.location.href, '');
  assert.equal(store.size, 0);
});

test('pop-up bloqueado não deixa rascunho para trás', () => {
  const { store } = fakeWindow({ blocked: true });
  assert.equal(openMessageWindow(7, { draft: 'Olá' }), 'blocked');
  assert.equal(store.size, 0);
});

test('link do Canvas só filtra pelo curso quando ele é certo', async () => {
  const { conversationUrl } = await import('../src/lib/messageThread.js');
  const base = 'https://canvas.test';
  assert.match(conversationUrl(base, { context_code: 'course_7' }), /course_7/);
  assert.match(conversationUrl(base, { audience_contexts: { courses: { 3: [] } } }), /course_3/);
  assert.equal(
    conversationUrl(base, { audience_contexts: { courses: { 1: [], 2: [] } } }),
    `${base}/conversations#filter=type=inbox`,
  );
});
