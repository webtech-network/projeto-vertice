import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmailToken, readEmailToken } from '../src/lib/account/emailToken.js';
import { resolveCanvasLogin, syntheticEmail } from '../src/lib/canvasAccountLink.js';

const canvas = { canvasUserId: 7, canvasBaseUrl: 'https://escola.example' };
const synthetic = syntheticEmail(7, canvas.canvasBaseUrl);

function fakeAdmin(users, { updateError = null } = {}) {
  const query = { select: () => query, eq: () => query, order: async () => ({ data: users.map((u) => ({ user_id: u.id })), error: null }) };
  const updates = [];
  return {
    updates,
    from: () => query,
    auth: {
      admin: {
        getUserById: async (id) => ({ data: { user: users.find((u) => u.id === id) }, error: null }),
        updateUserById: async (id, attrs) => {
          updates.push([id, attrs.email]);
          return { error: updateError };
        },
      },
    },
  };
}

test('token: aceita o válido e recusa adulterado, vencido ou de outra chave', () => {
  const data = { userId: 'a', from: 'x@y.z', to: 'n@y.z' };
  const token = createEmailToken(data, 'chave', 0);
  assert.deepEqual(readEmailToken(token, 'chave', 1), data);
  assert.equal(readEmailToken(`${token}x`, 'chave', 1), null);
  assert.equal(readEmailToken(token, 'outra', 1), null);
  assert.equal(readEmailToken(token, 'chave', 31 * 60_000), null);
});

test('conta sintética recebe o e-mail do Canvas e continua a mesma', async () => {
  const admin = fakeAdmin([{ id: 'a', email: synthetic }]);
  const login = await resolveCanvasLogin(admin, { ...canvas, canvasEmail: 'eu@escola.example' });
  assert.deepEqual(login, { email: 'eu@escola.example', linked: true });
  assert.deepEqual(admin.updates, [['a', 'eu@escola.example']]);
});

test('e-mail do Canvas já usado: mantém a conta sintética', async () => {
  const admin = fakeAdmin([{ id: 'a', email: synthetic }], { updateError: { code: 'email_exists' } });
  const login = await resolveCanvasLogin(admin, { ...canvas, canvasEmail: 'eu@escola.example' });
  assert.equal(login.email, synthetic);
});

test('e-mail trocado no Perfil prevalece sobre o do Canvas', async () => {
  const admin = fakeAdmin([{ id: 'a', email: 'meu@gmail.com', app_metadata: { canvas_login_key: 'https://escola.example|7' } }]);
  const login = await resolveCanvasLogin(admin, { ...canvas, canvasEmail: 'eu@escola.example' });
  assert.equal(login.email, 'meu@gmail.com');
  assert.equal(admin.updates.length, 0);
});

test('sem conta: usa o e-mail do Canvas ou o sintético', async () => {
  assert.equal((await resolveCanvasLogin(fakeAdmin([]), { ...canvas, canvasEmail: 'a@b.co' })).email, 'a@b.co');
  assert.equal((await resolveCanvasLogin(fakeAdmin([]), { ...canvas, canvasEmail: null })).email, synthetic);
});
