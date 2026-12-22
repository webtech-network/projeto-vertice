import test from 'node:test';
import assert from 'node:assert/strict';
import { cachedCanvasRead, invalidateUserCanvasCache, updateUserCanvasCache } from '../src/lib/canvasServerCache.js';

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

test('cache negativo: falha com errorTtlMs não repete o fetch', async () => {
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    throw new Error('canvas fora');
  };
  const opts = { ttlMs: 1000, errorTtlMs: 1000 };
  await assert.rejects(cachedCanvasRead('neg1', 'k', fetcher, opts), /canvas fora/);
  await assert.rejects(cachedCanvasRead('neg1', 'k', fetcher, opts), /canvas fora/);
  assert.equal(calls, 1);
});

test('sem errorTtlMs a falha não é cacheada', async () => {
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    throw new Error('x');
  };
  await assert.rejects(cachedCanvasRead('neg2', 'k', fetcher));
  await assert.rejects(cachedCanvasRead('neg2', 'k', fetcher));
  assert.equal(calls, 2);
});

test('resposta gigante não entra no cache (só single-flight)', async () => {
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    return { big: 'x'.repeat(9 * 1024 * 1024) };
  };
  await cachedCanvasRead('big1', 'k', fetcher);
  await cachedCanvasRead('big1', 'k', fetcher);
  assert.equal(calls, 2);
});

test('updateUserCanvasCache corrige o valor em cache sem novo fetch', async () => {
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    return { courses: [{ id: 1, is_favorite: false }, { id: 2, is_favorite: true }] };
  };
  await cachedCanvasRead('u-upd', 'userCourses', fetcher);
  const ok = updateUserCanvasCache('u-upd', 'userCourses', (v) => ({
    ...v,
    courses: v.courses.map((c) => (c.id === 1 ? { ...c, is_favorite: true } : c)),
  }));
  assert.equal(ok, true);
  const value = await cachedCanvasRead('u-upd', 'userCourses', fetcher);
  assert.equal(calls, 1);
  assert.equal(value.courses[0].is_favorite, true);
  // Sem valor em cache: não corrige (quem chama invalida).
  assert.equal(updateUserCanvasCache('u-upd', 'nada', (v) => v), false);
});
