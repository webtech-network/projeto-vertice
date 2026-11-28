import test from 'node:test';
import assert from 'node:assert/strict';
import { cachedCanvasRead, invalidateUserCanvasCache } from '../src/lib/canvasServerCache.js';

test('single-flight: chamadas simultâneas usam um só fetch', async () => {
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    return { n: 1 };
  };
  await Promise.all([cachedCanvasRead('u1', 'k', fetcher), cachedCanvasRead('u1', 'k', fetcher)]);
  assert.equal(calls, 1);
});

test('cada chamador recebe uma cópia independente', async () => {
  const [a, b] = await Promise.all([
    cachedCanvasRead('u2', 'k', async () => ({ list: [1, 2] })),
    cachedCanvasRead('u2', 'k', async () => ({ list: [9] })),
  ]);
  assert.notEqual(a, b);
  a.list.push(3);
  const c = await cachedCanvasRead('u2', 'k', async () => ({ list: [] }));
  assert.deepEqual(c.list, [1, 2]);
});

test('invalidate descarta o cache do usuário, sem afetar outro', async () => {
  let calls = 0;
  const fetcher = async () => ++calls;
  await cachedCanvasRead('u3', 'k', fetcher);
  await cachedCanvasRead('u4', 'k', fetcher);
  invalidateUserCanvasCache('u3');
  await cachedCanvasRead('u3', 'k', fetcher);
  await cachedCanvasRead('u4', 'k', fetcher);
  assert.equal(calls, 3);
});

test('falha não fica em cache', async () => {
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    if (calls === 1) throw new Error('x');
    return 'ok';
  };
  await assert.rejects(cachedCanvasRead('u5', 'k', fetcher));
  assert.equal(await cachedCanvasRead('u5', 'k', fetcher), 'ok');
});

test('invalidar durante fetch em voo não cacheia o valor antigo', async () => {
  let release;
  const gate = new Promise((r) => (release = r));
  const pending = cachedCanvasRead('u6', 'k', async () => {
    await gate;
    return 'velho';
  });
  invalidateUserCanvasCache('u6');
  release();
  assert.equal(await pending, 'velho'); // quem esperava recebe...
  assert.equal(await cachedCanvasRead('u6', 'k', async () => 'novo'), 'novo'); // ...mas não fica em cache
});
